'use client';

import { type CSSProperties } from 'react';
import { Box, Group, Text } from '@mantine/core';
import { IconLock, IconNfc, IconWallet } from '@tabler/icons-react';

const SILVER = '#e4e4e7';
const SILVER_DIM = '#8d8d94';

const mono = { fontVariantNumeric: 'tabular-nums' } as const;

// Embossed look: light edge below, dark edge above
const EMBOSS: CSSProperties = {
  color: SILVER,
  textShadow: '0 1px 0 rgba(255,255,255,0.22), 0 -1px 0 rgba(0,0,0,0.9)',
};

const LABEL: CSSProperties = {
  fontSize: 10,
  fontWeight: 500,
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  color: SILVER_DIM,
};

interface BankrollSummaryProps {
  balanceCents: number;
  lockedCents: number;
}

export function UserBalanceSheet({ balanceCents, lockedCents }: BankrollSummaryProps) {
  const totalCents = balanceCents + lockedCents;
  const balanceEuros = balanceCents / 100;
  const lockedEuros = lockedCents / 100;
  const totalEuros = totalCents / 100;

  const rows = [
    {
      key: 'available',
      icon: <IconWallet size={14} color={SILVER} />,
      label: 'Liquid Balance',
      amount: balanceEuros,
      color: SILVER,
    },
    {
      key: 'locked',
      icon: <IconLock size={14} color={SILVER_DIM} />,
      label: 'Locked in Bets',
      amount: lockedEuros,
      color: SILVER_DIM,
    },
  ];

  return (
    <Box
      mt={20}
      mb="lg"
      p="lg"
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 420,
        aspectRatio: '1.586 / 1',
        minHeight: 230,
        margin: '20px auto 16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: 18,
        overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.09)',
        // matte black body, soft sheen top-left, fine diagonal grain
        background: [
          'radial-gradient(120% 90% at 0% 0%, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 55%)',
          'repeating-linear-gradient(115deg, rgba(255,255,255,0.018) 0 1px, rgba(0,0,0,0) 1px 4px)',
          'linear-gradient(135deg, #202022 0%, #0b0b0c 48%, #19191b 100%)',
        ].join(', '),
        boxShadow:
          '0 18px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.8)',
      }}
    >
      {/* Top: card name + contactless */}
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Text
          style={{
            ...EMBOSS,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
          }}
        >
          Bankroll
        </Text>
        <IconNfc size={26} color={SILVER_DIM} stroke={1.4} />
      </Group>

      {/* Middle: chip + total */}
      <Box>
        <Box
          mb={14}
          style={{
            width: 42,
            height: 32,
            borderRadius: 6,
            background:
              'linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.6)',
            backgroundImage:
              'linear-gradient(90deg, transparent 32%, rgba(0,0,0,0.28) 32% 33%, transparent 33% 66%, rgba(0,0,0,0.28) 66% 67%, transparent 67%), linear-gradient(0deg, transparent 47%, rgba(0,0,0,0.28) 47% 53%, transparent 53%), linear-gradient(135deg, #f1f1f3 0%, #a4a4aa 45%, #dcdce0 70%, #8b8b92 100%)',
          }}
        />
        <Text style={LABEL}>Net Balance</Text>
        <Text
          mt={2}
          fw={600}
          style={{ ...EMBOSS, ...mono, fontSize: 30, lineHeight: 1.15, letterSpacing: '0.06em' }}
        >
          €{totalEuros.toFixed(2)}
        </Text>
      </Box>

      {/* Bottom: allocation split + currency */}
      <Group justify="space-between" align="flex-end" wrap="nowrap" gap="md">
        <Group gap={24} wrap="nowrap" align="flex-end">
          {rows.map((r) => (
            <Box key={r.key} style={{ minWidth: 0 }}>
              <Group gap={5} wrap="nowrap" mb={2}>
                {r.icon}
                <Text style={{ ...LABEL, fontSize: 9 }} truncate>
                  {r.label}
                </Text>
              </Group>
              <Text
                fw={600}
                style={{
                  ...mono,
                  fontSize: 14,
                  letterSpacing: '0.05em',
                  color: r.color,
                  textShadow: EMBOSS.textShadow,
                }}
              >
                €{r.amount.toFixed(2)}
              </Text>
            </Box>
          ))}
        </Group>

        <Text
          style={{
            ...EMBOSS,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.2em',
          }}
        >
          EUR
        </Text>
      </Group>

      {/* Allocation line, flush along the bottom edge of the card */}
      {totalCents > 0 && (
        <Box
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 3,
            display: 'flex',
          }}
        >
          <Box
            style={{
              width: `${(balanceCents / totalCents) * 100}%`,
              backgroundColor: SILVER,
              transition: 'width 300ms ease',
            }}
          />
          <Box
            style={{
              width: `${(lockedCents / totalCents) * 100}%`,
              backgroundColor: '#4a4a50',
              transition: 'width 300ms ease',
            }}
          />
        </Box>
      )}
    </Box>
  );
}