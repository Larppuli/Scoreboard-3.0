'use client';

import { Card, Text, Group, Badge, Stack, Divider, ThemeIcon } from '@mantine/core';
import { IconCheck, IconX, IconClock, IconTrophy } from '@tabler/icons-react';
import { PlacedBetCardProps } from '@/app/types';

export function PlacedBetCard({ bet }: PlacedBetCardProps) {
  const { title, category, selectionLabel, odds, stakeCents, status } = bet;

  const stakeEuros = stakeCents / 100;
  const potentialPayoutEuros = stakeEuros * odds;
  const netWinningsEuros = potentialPayoutEuros - stakeEuros;

  // Status configuration map
  const statusConfig = {
    active: {
      badgeColor: 'blue',
      badgeText: 'Active',
      icon: IconClock,
      iconColor: 'blue',
    },
    won: {
      badgeColor: 'green',
      badgeText: 'Won',
      icon: IconCheck,
      iconColor: 'green',
    },
    lost: {
      badgeColor: 'red',
      badgeText: 'Lost',
      icon: IconX,
      iconColor: 'red',
    },
    cancelled: {
      badgeColor: 'gray',
      badgeText: 'Cancelled',
      icon: IconX,
      iconColor: 'gray',
    },
  }[status];

  const StatusIcon = statusConfig.icon;

  return (
    <Card 
      withBorder 
      p="md" 
      radius="md" 
      bg="dark.8" 
      style={{ borderColor: 'var(--mantine-color-dark-5)' }}
    >
      {/* Header: Title, Category & Status */}
      <Group justify="space-between" align="center" mb="xs">
        <Group gap="xs" align="center">
          <ThemeIcon size="sm" radius="xl" variant="light" color={statusConfig.iconColor}>
            <StatusIcon size={12} stroke={2.5} />
          </ThemeIcon>
          <div>
            <Text fw={700} c="white" size="sm" style={{ lineHeight: 1.2 }}>
              {title}
            </Text>
            <Text size="xs" c="dimmed">
              {category}
            </Text>
          </div>
        </Group>

        <Badge variant="light" color={statusConfig.badgeColor} size="xs" radius="sm">
          {statusConfig.badgeText}
        </Badge>
      </Group>

      <Divider color="dark.6" my="xs" />

      {/* Selection & Odds */}
      <Group justify="space-between" align="center" mb="xs">
        <div>
          <Text size="xs" c="dimmed" fw={600} tt="uppercase">
            Selection
          </Text>
          <Text size="sm" fw={700} c="white">
            {selectionLabel}
          </Text>
        </div>

        <div style={{ textAlign: 'right' }}>
          <Text size="xs" c="dimmed" fw={600} tt="uppercase">
            Odds
          </Text>
          <Text size="sm" fw={800} c="yellow.4" style={{ fontFamily: 'monospace' }}>
            {odds.toFixed(2)}
          </Text>
        </div>
      </Group>

      {/* Financial Details (Stake & Returns/Losses) */}
      <Stack gap={4} pt="xs" style={{ borderTop: '1px dashed var(--mantine-color-dark-6)' }}>
        <Group justify="space-between" align="center">
          <Text size="xs" c="dimmed">
            Placed Wager:
          </Text>
          <Text size="xs" fw={700} c="gray.3" style={{ fontFamily: 'monospace' }}>
            €{stakeEuros.toFixed(2)}
          </Text>
        </Group>

        {/* ACTIVE BET: Show Possible Win */}
        {status === 'active' && (
          <Group justify="space-between" align="center">
            <Text size="xs" c="dimmed" fw={600}>
              Possible Win:
            </Text>
            <Text size="sm" fw={800} c="green.4" style={{ fontFamily: 'monospace' }}>
              €{potentialPayoutEuros.toFixed(2)}
            </Text>
          </Group>
        )}

        {/* WON BET: Show Total Payout & Net Profit */}
        {status === 'won' && (
          <>
            <Group justify="space-between" align="center">
              <Group gap={4} align="center">
                <IconTrophy size={14} color="#14d68f" />
                <Text size="xs" c="green.4" fw={700}>
                  Total Payout:
                </Text>
              </Group>
              <Text size="sm" fw={900} c="green.4" style={{ fontFamily: 'monospace' }}>
                €{potentialPayoutEuros.toFixed(2)}
              </Text>
            </Group>
            <Group justify="space-between" align="center">
              <Text size="xs" c="dimmed">
                Net Profit:
              </Text>
              <Text size="xs" fw={700} c="green.3" style={{ fontFamily: 'monospace' }}>
                +€{netWinningsEuros.toFixed(2)}
              </Text>
            </Group>
          </>
        )}

        {/* LOST BET: Show Final Outcome */}
        {status === 'lost' && (
          <Group justify="space-between" align="center">
            <Text size="xs" c="dimmed">
              Result:
            </Text>
            <Text size="xs" fw={700} c="red.4">
              -€{stakeEuros.toFixed(2)}
            </Text>
          </Group>
        )}
      </Stack>
    </Card>
  );
}