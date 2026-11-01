'use client';

import { Card, Text, Group, Badge, Box } from '@mantine/core';
import { IconTicket, IconCheck, IconX, IconClock, IconAlertCircle } from '@tabler/icons-react';
import { PlacedBetCardProps } from '@/app/types';

const mono = { fontVariantNumeric: 'tabular-nums' } as const;

export function PlacedBetCard({ bet }: PlacedBetCardProps) {
  const { title, category, selectionLabel, odds, stakeCents, status, createdAt } = bet;

  const stakeEuros = stakeCents / 100;
  const potentialPayoutEuros = stakeEuros * odds;

  // Format date cleanly
  const dateFormatted = createdAt 
    ? new Date(createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';

  // Modern Casino / Sportsbook UI configuration
  const statusConfig = {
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
    cancelled: {
      badgeBg: 'rgba(107, 114, 128, 0.15)',
      badgeColor: 'gray',
      badgeText: 'Cancelled',
      icon: IconAlertCircle,
      textColor: 'gray.4',
    },
  }[status];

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
          border: '1px solid var(--mantine-color-dark-6)'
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

      {/* Timestamp footer if available */}
      {dateFormatted && (
        <Text size="10px" c="dimmed" ta="right" mt={8} style={{ ...mono }}>
          Placed: {dateFormatted}
        </Text>
      )}
    </Card>
  );
}