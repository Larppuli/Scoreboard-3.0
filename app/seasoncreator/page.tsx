// app/admin/seed-season/page.tsx
'use client';
import { useState } from 'react';
import { Container, Paper, Title, Text, Button, Stack, Notification } from '@mantine/core';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { SeasonDoc } from '@/app/types';
import { IconDatabasePlus } from '@tabler/icons-react';

export default function SeedSeasonPage() {
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateSeason = async () => {
    setLoading(true);
    setSuccessMessage(null);
    setError(null);

    try {
      // Hardcoded dates for H1 2026: January 1, 2026 to June 30, 2026
      const startDate = new Date(2026, 0, 1);
      const endDate = new Date(2026, 5, 30, 23, 59, 59);
      const seasonName = 'H1 2026';

      const newSeason: SeasonDoc = {
        name: seasonName,
        startDate: Timestamp.fromDate(startDate),
        endDate: Timestamp.fromDate(endDate),
        status: 'active',
        winnerId: null,
        pointsConfig: {
          game: {
            winnerBase: 3,
            winnerPerExtra: 0,
            loserBase: 0,
            loserPerExtra: 0,
          },
        },
      };

      const docRef = await addDoc(collection(db, 'seasons'), newSeason);
      setSuccessMessage(`Successfully created season "${seasonName}" with ID: ${docRef.id}`);
    } catch (err: any) {
      console.error('Error creating season:', err);
      setError(err.message || 'Failed to create season.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container size={420} my={80}>
      <Paper radius="md" p="xl" withBorder shadow="md">
        <Stack gap="md">
          <Title order={2} ta="center">Seed Active Season</Title>
          <Text c="dimmed" size="sm" ta="center">
            Clicking the button below will automatically create and push the <b>H1 2026</b> active season document into Firestore.
          </Text>

          {successMessage && (
            <Notification color="green" onClose={() => setSuccessMessage(null)}>
              {successMessage}
            </Notification>
          )}

          {error && (
            <Notification color="red" onClose={() => setError(null)}>
              {error}
            </Notification>
          )}

          <Button 
            fullWidth 
            size="md" 
            onClick={handleCreateSeason} 
            loading={loading}
            leftSection={<IconDatabasePlus size={18} />}
          >
            Create H1 2026 Season
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}