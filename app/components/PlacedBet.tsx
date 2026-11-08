'use client';

import { Card, Text, Group, Badge, Box } from '@mantine/core';
import { IconTicket, IconCheck, IconX, IconClock, IconUsers, IconUser } from '@tabler/icons-react';
import { PlacedBetCardProps } from '@/app/types';

const mono = { fontVariantNumeric: 'tabular-nums' } as const;

// Optional ownerName: when set (e.g. on the Friends' Bets tab), the card shows who placed the bet
type Props = PlacedBetCardProps & { ownerName?: string };

export function PlacedBetCard({ bet, ownerName }: Props) {
  const { title, category, selectionLabel, odds, stakeCents, status, createdAt, participants, settledAt } = bet;

  const stakeEuros = stakeCents / 100;
  const potentialPayoutEuros = stakeEuros * odds;

  // Helper to safely format Firestore timestamps, dates, or strings
  const formatDate = (val: any) => {
    if (!val) return '';
    try {
      const dateObj = val?.toDate?.() ? val.toDate() : new Date(val);
      if (isNaN(dateObj.getTime())) return '';
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const dateFormatted = formatDate(createdAt);
  const settledFormatted = formatDate(settledAt);

  const isCustomBet = category === 'Custom Bet' || (participants && participants.length > 0);

  // Modern Casino / Sportsbook UI configuration
  const statusConfigs = {
    active: {
      badgeBg: 'rgba(59, 130, 246, 0.15)',
      badgeColor: 'blue',
      badgeText: 'Active',
      icon: IconClock,
      textColor: 'blue.4',
    },
    won: {
      badgeBg: 'rgba(16, 185, 129, 0.15)',
      badgeColor: 'green',
      badgeText: 'Won',
      icon: IconCheck,
      textColor: 'green.4',
    },
    lost: {
      badgeBg: 'rgba(239, 68, 68, 0.15)',
      badgeColor: 'red',
      badgeText: 'Lost',
      icon: IconX,
      textColor: 'red.4',
    },
  } as const;

  // Fallback so unknown statuses (void, cancelled, ...) don't crash the card
  const statusConfig =
    statusConfigs[status as keyof typeof statusConfigs] ?? {
      badgeBg: 'rgba(134, 142, 150, 0.15)',
      badgeColor: 'gray',
      badgeText: String(status || 'Closed'),
      icon: IconClock,
      textColor: 'gray.4',
    };

  const StatusIcon = statusConfig.icon;

  return (
    <Card
      withBorder
      p="md"
      radius="lg"
      bg="dark.8"
      style={{
        borderColor: 'var(--mantine-color-dark-5)',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
      }}
    >
      {/* Who placed the bet (friends' bets only) */}
      {ownerName && (
        <Group gap={6} align="center" mb={10}>
          <IconUser size={16} color="var(--mantine-color-yellow-4)" />
          <Text size="sm" fw={800} c="yellow.4">
            {ownerName}
          </Text>
        </Group>
      )}

      {/* Top Header: Category & Modern Status Badge */}
      <Group justify="space-between" align="center" mb={10}>
        <Group gap={6} align="center">
          <IconTicket size={16} color="#14d68f" />
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={0.5}>
            {category}
          </Text>
        </Group>

        <Badge
          variant="light"
          color={statusConfig.badgeColor}
          size="sm"
          radius="sm"
          leftSection={<StatusIcon size={12} />}
          style={{ fontWeight: 700 }}
        >
          {statusConfig.badgeText}
        </Badge>
      </Group>

      {/* Main Title / Market Question */}
      <Text fw={700} c="white" size="sm" mb="sm" style={{ lineHeight: 1.3 }}>
        {title}
      </Text>

      {/* Selection & Odds Tile */}
      <Box
        p="sm"
        mb="md"
        style={{
          backgroundColor: 'var(--mantine-color-dark-7)',
          borderRadius: '10px',
          border: '1px solid var(--mantine-color-dark-6)',
        }}
      >
        <Group justify="space-between" align="center">
          <div>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Selection
            </Text>
            <Text size="sm" fw={800} c="white">
              {selectionLabel}
            </Text>
          </div>

          <div style={{ textAlign: 'right' }}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Odds
            </Text>
            <Text size="md" fw={900} c="yellow.4" style={{ ...mono, letterSpacing: '-0.5px' }}>
              @{odds.toFixed(2)}
            </Text>
          </div>
        </Group>

        {/* Display Participants for Custom Bets */}
        {isCustomBet && participants && participants.length > 0 && (
          <Box pt={8} mt={8} style={{ borderTop: '1px dashed var(--mantine-color-dark-5)' }}>
            <Group gap={4} align="center" mb={2}>
              <IconUsers size={12} color="var(--mantine-color-dimmed)" />
              <Text size="xs" c="dimmed" fw={600} tt="uppercase">
                Match Participants
              </Text>
            </Group>
            <Text size="xs" fw={600} c="gray.3">
              {participants.join(' vs ')}
            </Text>
          </Box>
        )}
      </Box>

      {/* Financial Breakdown Footer */}
      <Group justify="space-between" align="center" pt={8} style={{ borderTop: '1px solid var(--mantine-color-dark-7)' }}>
        <div>
          <Text size="xs" c="dimmed" fw={600}>Stake</Text>
          <Text size="sm" fw={700} c="gray.2" style={{ ...mono }}>
            €{stakeEuros.toFixed(2)}
          </Text>
        </div>

        {/* ACTIVE BET */}
        {status === 'active' && (
          <div style={{ textAlign: 'right' }}>
            <Text size="xs" c="dimmed" fw={600}>Potential Payout</Text>
            <Text size="sm" fw={900} c="green.4" style={{ ...mono }}>
              €{potentialPayoutEuros.toFixed(2)}
            </Text>
          </div>
        )}

        {/* WON BET */}
        {status === 'won' && (
          <div style={{ textAlign: 'right' }}>
            <Text size="xs" c="green.4" fw={700}>Total Return</Text>
            <Text size="md" fw={900} c="green.4" style={{ ...mono }}>
              +€{potentialPayoutEuros.toFixed(2)}
            </Text>
          </div>
        )}

        {/* LOST BET */}
        {status === 'lost' && (
          <div style={{ textAlign: 'right' }}>
            <Text size="xs" c="red.4" fw={700}>Outcome</Text>
            <Text size="sm" fw={700} c="red.4" style={{ ...mono }}>
              €0.00
            </Text>
          </div>
        )}
      </Group>

      {/* Timestamps Footer */}
      <Group justify="space-between" align="center" mt={8}>
        {dateFormatted ? (
          <Text size="10px" c="dimmed" style={{ ...mono }}>
            Placed: {dateFormatted}
          </Text>
        ) : <div />}
        {settledFormatted && (
          <Text size="10px" c="dimmed" style={{ ...mono }}>
            Settled: {settledFormatted}
          </Text>
        )}
      </Group>
    </Card>
  );
}