// app/stats/SeasonCard.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Card, Group, Title, Badge, Text, ThemeIcon, 
  Skeleton, Box 
} from '@mantine/core';
import { 
  IconTrophy, IconCalendar, IconClock, 
  IconBallFootball, IconChevronRight 
} from '@tabler/icons-react';
import { doc, getDoc, collection, query, where, getCountFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { Season, SeasonCardProps } from '@/app/types';

function formatDate(timestamp: Season['startDate']): string {
  return timestamp?.toDate ? timestamp.toDate().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  }) : 'N/A';
}

  const formatEndDate = (timestamp: any): string => {
    if (!timestamp?.toDate) return 'N/A';
    const endDate = timestamp.toDate();
    const adjustedMs = endDate.getTime() - 24 * 60 * 60 * 1000;
    const adjustedDate = new Date(adjustedMs);
    return adjustedDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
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
  const [loadingDetails, setLoadingDetails] = useState(true);

  useEffect(() => {
    async function fetchSeasonDetails() {
      try {
        setLoadingDetails(true);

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
      } finally {
        setLoadingDetails(false);
      }
    }

    fetchSeasonDetails();
  }, [season.id, season.status, season.winnerId]);

  const hasWinner = season.winnerId && winnerName && winnerName !== 'No winner';

  return (
    <Card
      component="div"
      withBorder
      padding="sm"
      radius="md"
      bg="var(--mantine-color-dark-8)"
      style={{ 
        cursor: 'pointer', 
        borderColor: 'var(--mantine-color-dark-5)',
        transition: 'all 0.15s ease',
      }}
      className="season-card-compact"
      onClick={onClick}
    >
      {/* Header */}
      <Group justify="space-between" align="center" wrap="nowrap" mb={8}>
        <Group gap="xs" wrap="nowrap">
          <ThemeIcon 
            color={isActive ? 'green' : 'yellow'} 
            variant="light"
            size={32} 
            radius="sm"
          >
            {isActive ? (
              <IconClock size={16} />
            ) : (
              <IconTrophy size={16} style={{ color: '#ffd43b' }} />
            )}
          </ThemeIcon>
          <div>
            <Title order={5} c="white" fw={700} style={{ lineHeight: 1.2 }}>
              {season.name}
            </Title>
            <Text size="10px" c="dimmed" fw={500}>
              {isActive ? 'Active Season' : 'Closed Season'}
            </Text>
          </div>
        </Group>

        <Group gap={4} wrap="nowrap">
          {isActive && daysLeft !== null && (
            <Badge 
              color={daysLeft < 0 ? 'red' : daysLeft <= 7 ? 'yellow' : 'blue'} 
              variant="light" 
              size="xs"
              radius="sm"
            >
              {daysLeft < 0 ? 'Ended' : daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
            </Badge>
          )}
          <Badge 
            color={isActive ? 'green' : 'yellow'} 
            variant={isActive ? 'filled' : 'light'} 
            size="xs"
            radius="sm"
            tt="uppercase"
            fw={700}
          >
            {isActive ? 'Active' : 'Closed'}
          </Badge>
        </Group>
      </Group>

      {/* Inline Stat Strip */}
      <Box 
        py={6} 
        px={10}
        style={{ 
          borderRadius: 'var(--mantine-radius-sm)',
          backgroundColor: 'var(--mantine-color-dark-9)',
          border: '1px solid var(--mantine-color-dark-6)'
        }}
      >
        <Group justify="space-between" align="center" wrap="nowrap">
          <Group gap={4} wrap="nowrap">
            <IconCalendar size={13} color="var(--mantine-color-dimmed)" />
            <Text size="xs" c="dimmed" fw={500}>
              {formatDate(season.startDate)} – {formatEndDate(season.endDate)}
            </Text>
          </Group>

          <Group gap={4} wrap="nowrap">
            <IconBallFootball size={13} color="var(--mantine-color-blue-4)" />
            {loadingDetails ? (
              <Skeleton height={12} width={24} radius="xs" />
            ) : (
              <Text size="xs" fw={700} c="gray.3">
                {gameCount ?? 0} {gameCount === 1 ? 'game' : 'games'}
              </Text>
            )}
          </Group>
        </Group>
      </Box>

      {/* Winner Bar for Closed Seasons */}
      {!isActive && (
        <Box 
          mt={6}
          py={4}
          px={10}
          style={{ 
            borderRadius: 'var(--mantine-radius-sm)',
            backgroundColor: hasWinner ? 'rgba(250, 176, 5, 0.06)' : 'var(--mantine-color-dark-9)',
            border: `1px solid ${hasWinner ? 'rgba(250, 176, 5, 0.2)' : 'var(--mantine-color-dark-6)'}`
          }}
        >
          <Group justify="space-between" align="center" wrap="nowrap">
            <Group gap={4} wrap="nowrap">
              <IconTrophy size={13} style={{ color: hasWinner ? '#ffd43b' : 'var(--mantine-color-dimmed)' }} />
              <Text size="xs" fw={700} c={hasWinner ? '#ffd43b' : 'dimmed'}>
                Winner
              </Text>
            </Group>

            {loadingDetails ? (
              <Skeleton height={12} width={60} radius="xs" />
            ) : (
              <Text size="xs" fw={700} c={hasWinner ? 'white' : 'dimmed'} truncate>
                {season.winnerId ? (winnerName || 'Unknown') : 'No winner'}
              </Text>
            )}
          </Group>
        </Box>
      )}

      {/* Footer Cue */}
      <Group justify="flex-end" align="center" mt={6} gap={2}>
        <Text size="10px" fw={600} c="dimmed">
          View stats
        </Text>
        <IconChevronRight 
          size={12} 
          className="action-arrow"
          style={{ color: 'var(--mantine-color-dimmed)', transition: 'transform 0.15s ease' }} 
        />
      </Group>
    </Card>
  );
}