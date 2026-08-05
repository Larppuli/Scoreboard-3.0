// app/stats/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { Container, Title, Text, Stack, Group, Loader, Center, SimpleGrid, UnstyledButton } from '@mantine/core';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season } from '@/app/types';
import { useRouter } from 'next/navigation';
import { SeasonCard } from '@/app/components/SeasonCard';
import { IconMapPin, IconChevronRight } from '@tabler/icons-react';

export default function StatsPage() {
  const router = useRouter();
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSeasons() {
      try {
        const seasonsRef = collection(db, 'seasons');
        const q = query(seasonsRef, orderBy('startDate', 'desc'));
        const snapshot = await getDocs(q);

        const fetchedSeasons: Season[] = [];
        snapshot.forEach((docSnap) => {
          fetchedSeasons.push({ id: docSnap.id, ...(docSnap.data() as any) });
        });

        setSeasons(fetchedSeasons);
      } catch (err) {
        console.error('Failed to load seasons', err);
      } finally {
        setLoading(false);
      }
    }

    fetchSeasons();
  }, []);

  if (loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const activeSeasons = seasons.filter((s) => s.status === 'active');
  const closedSeasons = seasons.filter((s) => s.status !== 'active');

  return (
    <Container size="lg" my={30} pb={80}>
      <Group justify="space-between" align="center" mb="lg">
        <div>
          <Title order={2} c="white" fw={800}>Season Statistics</Title>
          <Text c="dimmed" size="sm" mt={2}>
            Overview of all active and closed seasons
          </Text>
        </div>
      </Group>

      {/* Subtler, sleek map navigation banner */}
      <UnstyledButton
        onClick={() => router.push('/games/map')}
        style={{
          width: '100%',
          display: 'block',
          padding: '14px 18px',
          borderRadius: 'var(--mantine-radius-md)',
          backgroundColor: 'var(--mantine-color-dark-8)',
          border: '1px solid var(--mantine-color-dark-5)',
          transition: 'background-color 0.15s ease, border-color 0.15s ease',
        }}
        className="map-banner-btn"
      >
        <Group justify="space-between" align="center">
          <Group gap="sm">
            <IconMapPin size={20} style={{ color: 'var(--mantine-color-dimmed)' }} />
            <div>
              <Text fw={600} c="gray.2" size="sm">Explore Game Map</Text>
              <Text size="xs" c="dimmed">View all recorded match locations</Text>
            </div>
          </Group>
          <IconChevronRight size={16} style={{ color: 'var(--mantine-color-dimmed)' }} />
        </Group>
      </UnstyledButton>

      {seasons.length === 0 ? (
        <Text c="dimmed" ta="center" py={60}>
          No seasons found in the database.
        </Text>
      ) : (
        <Stack gap="xl" mt="xl">
          {activeSeasons.length > 0 && (
            <Stack gap="md">
              <Text size="xs" fw={700} c="blue.4" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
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
              <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.5px' }}>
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
    </Container>
  );
}