// app/dashboard/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { Container, Paper, Title, Text, Button, Stack, Group, Avatar, ActionIcon, useMantineColorScheme, Badge, Loader, Center } from '@mantine/core';
import { IconBallFootball, IconLogout, IconSun, IconMoon, IconTrophy } from '@tabler/icons-react';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Season } from '@/app/types';
import { SeasonCard } from '@/app/components/SeasonCard';

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [activeSeason, setActiveSeason] = useState<Season | null>(null);
  const [loadingSeason, setLoadingSeason] = useState(true);

  useEffect(() => {
    async function fetchActiveSeason() {
      try {
        const seasonsRef = collection(db, 'seasons');
        const q = query(seasonsRef, where('status', '==', 'active'));
        const seasonSnapshot = await getDocs(q);

        let currentSeason: Season | null = null;
        seasonSnapshot.forEach((docSnap) => {
          currentSeason = { id: docSnap.id, ...(docSnap.data() as any) };
        });
        setActiveSeason(currentSeason);
      } catch (err) {
        console.error('Failed to load active season', err);
      } finally {
        setLoadingSeason(false);
      }
    }

    fetchActiveSeason();
  }, []);

  if (loadingSeason) {
    return (
      <Center h="100vh">
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <Container size="lg" my={40}>
      <Paper radius="md" p="xl" withBorder shadow="md">
          <Group>
            <Avatar color="blue" radius="xl" size="lg">
              <IconBallFootball size={24} />
            </Avatar>
            <div>
              <Title order={2}>Poikainscore Dashboard</Title>
              <Text c="dimmed" size="sm">
                Welcome back, {user?.displayName || user?.email || 'Player'}!
              </Text>
            </div>
          </Group>

        <Stack gap="lg" mt="xl">
          <SeasonCard season={activeSeason!} onClick={() => router.push(`/stats/${activeSeason!.id}`)} />
        </Stack>
      </Paper>
    </Container>
  );
}