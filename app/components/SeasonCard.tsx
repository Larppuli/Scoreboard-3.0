// app/stats/SeasonCard.tsx
'use client';
import { useEffect, useState } from 'react';
import { Card, Group, Title, Badge, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconTrophy, IconCalendar, IconClock, IconBallFootball } from '@tabler/icons-react';
import { doc, getDoc, collection, query, where, getCountFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, SeasonCardProps } from '@/app/types';

function formatDate(timestamp: Season['startDate']): string {
  return timestamp?.toDate ? timestamp.toDate().toLocaleDateString() : 'N/A';
}

function getDaysLeft(endDateProp: Season['endDate']): number | null {
  if (!endDateProp?.toDate) return null;
  const endDate = endDateProp.toDate();
  const today = new Date();
  
  today.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  const diffTime = endDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function SeasonCard({ season, onClick }: SeasonCardProps) {
  const isActive = season.status === 'active';
  const daysLeft = isActive ? getDaysLeft(season.endDate) : null;

  const [winnerName, setWinnerName] = useState<string | null>(null);
  const [gameCount, setGameCount] = useState<number | null>(null);

  useEffect(() => {
    async function fetchSeasonDetails() {
      try {
        if (season.status === 'closed' && season.winnerId) {
          const userDoc = await getDoc(doc(db, 'users', season.winnerId));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setWinnerName(data.displayName || data.name || 'Unknown User');
          } else {
            setWinnerName('No winner');
          }
        }

        const gamesRef = collection(db, 'games');
        const q = query(gamesRef, where('seasonId', '==', season.id));
        const snapshot = await getCountFromServer(q);
        setGameCount(snapshot.data().count);
      } catch (err) {
        console.error('Failed to fetch season details', err);
        if (season.status === 'closed') setWinnerName('No winner');
        setGameCount(0);
      }
    }

    fetchSeasonDetails();
  }, [season.id, season.status, season.winnerId]);

  const hasWinner = season.winnerId && winnerName && winnerName !== 'No winner';

  return (
    <Card
      component="div"
      withBorder
      padding="lg"
      radius="md"
      shadow="md"
      bg="var(--mantine-color-dark-8)"
      style={{ 
        cursor: 'pointer', 
        borderColor: isActive ? 'var(--mantine-color-dark-4)' : 'var(--mantine-color-dark-5)',
        transition: 'transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease' 
      }}
      className="season-card-hover"
      onClick={onClick}
    >
      <style jsx>{`
        .season-card-hover:hover {
          transform: translateY(-2px);
          border-color: ${isActive ? 'var(--mantine-color-green-7)' : 'var(--mantine-color-dark-3)'};
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
        }
      `}</style>

      <Group justify="space-between" mb="sm">
        <Group gap="sm">
          <ThemeIcon 
            color={isActive ? 'green' : 'gray'} 
            variant="light" 
            size="lg" 
            radius="md"
          >
            {isActive ? (
              <IconClock size={20} />
            ) : (
              <IconTrophy 
                size={20} 
                style={{ 
                  color: '#ffd43b', 
                  filter: 'drop-shadow(0 0 6px rgba(250, 176, 5, 0.9))' 
                }} 
              />
            )}
          </ThemeIcon>
          <Title order={4} c="white">{season.name}</Title>
        </Group>
        <Group gap="xs">
          {isActive && daysLeft !== null && (
            <Badge color={daysLeft < 0 ? 'red' : daysLeft <= 7 ? 'yellow' : 'blue'} variant="light">
              {daysLeft < 0 ? 'Ended' : daysLeft === 0 ? 'Ends today!' : `${daysLeft} days left`}
            </Badge>
          )}
          <Badge color={isActive ? 'green' : 'gray'} variant="light">
            {isActive ? 'Active' : 'Closed'}
          </Badge>
        </Group>
      </Group>

      <Stack gap={6} mt="md">
        <Group gap="xs">
          <IconCalendar size={16} color="var(--mantine-color-dimmed)" />
          <Text size="xs" c="dimmed">
            <b>Start:</b> {formatDate(season.startDate)}
          </Text>
        </Group>
        <Group gap="xs">
          <IconCalendar size={16} color="var(--mantine-color-dimmed)" />
          <Text size="xs" c="dimmed">
            <b>End:</b> {formatDate(season.endDate)}
          </Text>
        </Group>
        <Group gap="xs">
          <IconBallFootball size={16} color="var(--mantine-color-dimmed)" />
          <Text size="xs" c="dimmed">
            <b>Games played:</b> {gameCount !== null ? gameCount : '...'}
          </Text>
        </Group>
        {!isActive && (
          <Group gap="xs" mt={4}>
            <IconTrophy 
              size={16} 
              style={{ 
                color: hasWinner ? '#ffd43b' : 'var(--mantine-color-dimmed)', 
                filter: hasWinner ? 'drop-shadow(0 0 5px rgba(250, 176, 5, 0.7))' : 'none' 
              }} 
            />
            <Text size="xs" fw={700} c={hasWinner ? 'yellow.4' : 'dimmed'}>
              Winner: {season.winnerId ? (winnerName || 'Loading...') : 'No winner'}
            </Text>
          </Group>
        )}
      </Stack>
    </Card>
  );
}