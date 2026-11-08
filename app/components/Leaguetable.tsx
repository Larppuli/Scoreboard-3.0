'use client';

import { Box, Group, Text } from '@mantine/core';
import { IconTrophy } from '@tabler/icons-react';
import { LeagueTableProps } from '@/app/types';

export function LeagueTable({ leagueTable }: LeagueTableProps) {
  if (leagueTable.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl" size="md">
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
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ flex: 1, letterSpacing: '0.4px' }}>
          Player
        </Text>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" ta="center" w={30} visibleFrom="xs">
          P
        </Text>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" ta="center" w={30}>
          W
        </Text>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" ta="center" w={30}>
          L
        </Text>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" ta="center" w={30}>
          GP
        </Text>
        <Text
          size="xs"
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
        const isLast = index === leagueTable.length - 1;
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
              borderBottom: isLast ? 'none' : '1px solid var(--mantine-color-dark-6)',
              backgroundColor: isFirst ? 'rgba(250, 176, 5, 0.05)' : 'transparent',
              transition: 'background-color 0.12s ease',
              cursor: 'default',
            }}
          >
            {/* Position with zone bar */}
            <Group gap={5} wrap="nowrap" w={28}>
              <Box w={3} h={16} bg={zoneColor} style={{ borderRadius: 2, flexShrink: 0 }} />
              <Text size="sm" fw={700} c={isFirst ? '#ffd43b' : 'gray.5'}>
                {index + 1}
              </Text>
            </Group>

            {/* Name */}
            <Group gap={6} wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
              {isFirst && <IconTrophy size={14} style={{ color: '#ffd43b', flexShrink: 0 }} />}
              <Text
                size="sm"
                fw={isFirst ? 700 : 500}
                c={isFirst ? 'white' : 'gray.3'}
                truncate
              >
                {row.name}
              </Text>
            </Group>

            {/* Played */}
            <Text size="sm" c="dimmed" ta="center" w={30} visibleFrom="xs">
              {row.played}
            </Text>

            {/* Wins */}
            <Text size="sm" fw={600} c="green.5" ta="center" w={30}>
              {row.wins}
            </Text>

            {/* Losses */}
            <Text size="sm" c="red.5" ta="center" w={30}>
              {row.losses}
            </Text>
            <Text size="sm" c="dimmed" ta="center" w={30}>
              {row.played}
            </Text>

            {/* Points */}
            <Box w={40} ta="center">
              <Text
                size="sm"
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