'use client';

import { useState, useEffect } from 'react';
import { 
  Stack, Group, Paper, Text, Badge, Box, Progress, ThemeIcon 
} from '@mantine/core';
import { IconFlame, IconClock, IconTrophy } from '@tabler/icons-react';
import { SeasonWinOddsProps } from '@/app/types';

// ---------------------------------------------------------------------------
// Sportsbook palette & CSS animations
// ---------------------------------------------------------------------------
const SB = {
  page: '#121212',
  row: '#1e1e1e',
  rowHover: '#262626',
  line: '#2e2e2e',
  green: '#027b5b',
  greenDeep: '#015c45',
  greenBright: '#14d68f',
  yellow: '#ffdf1b',
  oddsBtn: '#333333',
  oddsBtnHover: '#3d3d3d',
  text: '#ffffff',
  muted: '#8a8f98',
};

const SB_STYLES = `
@keyframes sb-pulse {
  0%   { box-shadow: 0 0 0 0 rgba(20, 214, 143, 0.7); }
  70%  { box-shadow: 0 0 0 7px rgba(20, 214, 143, 0); }
  100% { box-shadow: 0 0 0 0 rgba(20, 214, 143, 0); }
}
.sb-live-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: ${SB.greenBright};
  animation: sb-pulse 1.6s infinite;
}
.sb-row { transition: background-color 120ms ease; }
.sb-row:hover { background-color: ${SB.rowHover} !important; }
.sb-odds-btn { transition: background-color 120ms ease, transform 80ms ease; cursor: pointer; }
.sb-odds-btn:hover { background-color: ${SB.oddsBtnHover} !important; }
.sb-odds-btn:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) {
  .sb-live-dot { animation: none; }
}
`;

export function SeasonWinOdds({ leagueTable, isActive, startDate, endDate }: SeasonWinOddsProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
    timeRemainingRatio: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false, timeRemainingRatio: 1 });

  // Live Countdown Timer
  useEffect(() => {
    if (!endDate || !isActive) return;

    const startMs = startDate?.toDate ? startDate.toDate().getTime() : new Date(startDate || Date.now()).getTime();
    const targetMs = endDate.toDate ? endDate.toDate().getTime() : new Date(endDate).getTime();
    const totalDuration = Math.max(1, targetMs - startMs);

    const updateTimer = () => {
      const now = new Date().getTime();
      const difference = targetMs - now;

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, timeRemainingRatio: 0 });
      } else {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        const timeRemainingRatio = Math.min(1, Math.max(0, difference / totalDuration));
        setTimeLeft({ days, hours, minutes, seconds, isExpired: false, timeRemainingRatio });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [startDate, endDate, isActive]);

  if (leagueTable.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl" size="md">
        Not enough match data to generate sportsbook lines yet.
      </Text>
    );
  }

  // -------------------------------------------------------------------------
  // Bounded Logarithmic Odds Engine
  // -------------------------------------------------------------------------
  const maxPoints = Math.max(...leagueTable.map((p) => p.points));

  // Time urgency scaling factor (ranges from 1.0 down to 0.2 as time expires)
  const timeWeight = 0.2 + timeLeft.timeRemainingRatio * 0.8;

  const sportsbookLines = leagueTable.map((player) => {
    const winRate = player.played > 0 ? player.wins / player.played : 0.5;
    const pointDiff = player.points - maxPoints; // 0 for leader, negative for rest

    const pointPenalty = Math.exp(pointDiff * 0.12 * (1 / timeWeight));
    const formScore = 0.4 + winRate * 0.6;
    const powerRating = pointPenalty * 0.75 + formScore * 0.25;

    return {
      ...player,
      winRate,
      powerRating: Math.max(0.05, powerRating),
    };
  });

  const totalPower = sportsbookLines.reduce((sum, p) => sum + p.powerRating, 0);

  const formattedLines = sportsbookLines
    .map((p) => {
      const rawProb = totalPower > 0 ? p.powerRating / totalPower : 1 / leagueTable.length;

      const MIN_ODDS = 1.15;
      const MAX_ODDS = 15.0;

      const rawOdds = 1 / Math.max(0.01, rawProb);
      const decimalOdds = Math.min(MAX_ODDS, Math.max(MIN_ODDS, rawOdds));
      const impliedProbability = (1 / decimalOdds) * 100;

      return { ...p, decimalOdds, impliedProbability };
    })
    .sort((a, b) => a.decimalOdds - b.decimalOdds);

  const favorite = formattedLines[0];
  const marketOpen = isActive && !timeLeft.isExpired;

  // Countdown segments
  const segments: { value: string; label: string; color: string }[] = [];
  if (timeLeft.days > 0) segments.push({ value: String(timeLeft.days), label: 'DAYS', color: SB.yellow });
  segments.push({ value: String(timeLeft.hours).padStart(2, '0'), label: 'HRS', color: SB.text });
  segments.push({ value: String(timeLeft.minutes).padStart(2, '0'), label: 'MIN', color: SB.text });
  segments.push({ value: String(timeLeft.seconds).padStart(2, '0'), label: 'SEC', color: SB.greenBright });

  return (
    <Paper
      radius="md"
      p={0}
      style={{
        backgroundColor: SB.page,
        border: `1px solid ${SB.line}`,
        overflow: 'hidden',
      }}
    >
      <style>{SB_STYLES}</style>

      {/* ------------------------------------------------------------------ */}
      {/* Market header bar                                                  */}
      {/* ------------------------------------------------------------------ */}
      <Box
        px="md"
        py="sm"
        style={{
          background: `linear-gradient(90deg, ${SB.greenDeep} 0%, ${SB.green} 100%)`,
          borderBottom: `2px solid ${SB.yellow}`,
        }}
      >
        <Group justify="space-between" align="center" wrap="wrap" gap="md">
          <Group gap="sm" wrap="nowrap">
            <ThemeIcon variant="filled" size={36} radius="sm" style={{ backgroundColor: 'rgba(0,0,0,0.25)' }}>
              <IconFlame size={20} style={{ color: SB.yellow }} />
            </ThemeIcon>
            <div>
              <Text size="md" fw={900} c="white" tt="uppercase" style={{ letterSpacing: '0.6px', lineHeight: 1.1 }}>
                Outright Winner
              </Text>
              <Text size="xs" style={{ color: 'rgba(255,255,255,0.75)' }}>
                Season Winner
              </Text>
            </div>
          </Group>

          <Group gap={8} wrap="nowrap">
            {marketOpen && <div className="sb-live-dot" />}
            <Badge
              variant="filled"
              size="md"
              radius="sm"
              style={{
                backgroundColor: marketOpen ? SB.yellow : '#555',
                color: marketOpen ? '#111' : '#ddd',
                fontWeight: 900,
                letterSpacing: '0.5px',
              }}
            >
              {marketOpen ? 'LIVE ODDS' : 'MARKET CLOSED'}
            </Badge>
          </Group>
        </Group>
      </Box>

      <Box px="md" py="sm" style={{ backgroundColor: '#181818', borderBottom: `1px solid ${SB.line}` }}>
        <Group justify="space-between" align="center" wrap="wrap" gap="md">
          {marketOpen && endDate ? (
            <Group gap="sm" align="center" wrap="nowrap">
              <Group gap={6} wrap="nowrap">
                <IconClock size={20} style={{ color: SB.yellow }} />
                <Text size="xs" fw={800} tt="uppercase" style={{ color: SB.muted, letterSpacing: '0.5px' }}>
                  Market closes in
                </Text>
              </Group>

              <Group gap={6} wrap="nowrap" align="flex-start">
                {segments.map((seg, i) => (
                  <Group key={seg.label} gap={6} wrap="nowrap" align="flex-start">
                    <Box ta="center">
                      <Box
                        style={{
                          backgroundColor: '#000',
                          border: `1px solid ${SB.line}`,
                          borderRadius: 6,
                          minWidth: 48,
                          padding: '4px 8px',
                        }}
                      >
                        <Text
                          fw={900}
                          style={{
                            color: seg.color,
                            fontSize: 24,
                            lineHeight: 1.1,
                            fontVariantNumeric: 'tabular-nums',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                          }}
                        >
                          {seg.value}
                        </Text>
                      </Box>
                      <Text style={{ color: SB.muted, fontSize: 9, fontWeight: 700, letterSpacing: '0.6px', marginTop: 3 }}>
                        {seg.label}
                      </Text>
                    </Box>
                    {i < segments.length - 1 && (
                      <Text fw={900} style={{ color: SB.muted, fontSize: 20, lineHeight: '34px' }}>
                        :
                      </Text>
                    )}
                  </Group>
                ))}
              </Group>
            </Group>
          ) : (
            <Text size="sm" fw={700} style={{ color: SB.muted }}>
              Betting is closed for this season.
            </Text>
          )}

          {favorite && (
            <Group
              gap="xs"
              wrap="nowrap"
              px="sm"
              py={6}
              style={{
                backgroundColor: 'rgba(255, 223, 27, 0.08)',
                border: '1px solid rgba(255, 223, 27, 0.35)',
                borderRadius: 6,
              }}
            >
              <IconTrophy size={16} style={{ color: SB.yellow }} />
              <Text size="xs" fw={700} style={{ color: SB.muted }}>
                Favourite
              </Text>
              <Text size="sm" fw={800} c="white">
                {favorite.name}
              </Text>
              <Text size="sm" fw={900} style={{ color: SB.yellow }}>
                {favorite.decimalOdds.toFixed(2)}
              </Text>
            </Group>
          )}
        </Group>
      </Box>

      <Group justify="space-between" px="md" py={6} style={{ backgroundColor: '#161616', borderBottom: `1px solid ${SB.line}` }}>
        <Text size="xs" fw={700} style={{ color: SB.muted }}>
          Player
        </Text>
        <Text size="xs" fw={700} style={{ color: SB.muted }}>
          Win odds
        </Text>
      </Group>

      <Stack gap={0}>
        {formattedLines.map((line, index) => {
          const isFavorite = index === 0;

          return (
            <Box
              key={line.id}
              className="sb-row"
              px="md"
              py="sm"
              style={{
                backgroundColor: SB.row,
                borderBottom: `1px solid ${SB.line}`,
                borderLeft: `3px solid ${isFavorite ? SB.yellow : 'transparent'}`,
              }}
            >
              <Group justify="space-between" align="center" wrap="nowrap" gap="md">
                {/* Player details */}
                <Group gap="md" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" fw={800} w={24} style={{ color: isFavorite ? SB.yellow : SB.muted }}>
                    {index + 1}
                  </Text>

                  <Box style={{ minWidth: 0 }}>
                    <Group gap={6} wrap="nowrap">
                      <Text size="sm" fw={700} c="white" truncate>
                        {line.name}
                      </Text>
                      {isFavorite && (
                        <Badge
                          size="xs"
                          radius="sm"
                          variant="filled"
                          style={{ backgroundColor: SB.yellow, color: '#111', fontWeight: 900 }}
                        >
                          FAV
                        </Badge>
                      )}
                    </Group>

                    <Group gap={12} mt={2}>
                      <Text size="xs" style={{ color: SB.muted }}>
                        Pts: <Text span fw={700} c="gray.3">{line.points}</Text>
                      </Text>
                      <Text size="xs" style={{ color: SB.muted }}>
                        Win rate: <Text span fw={700} c="gray.3">{(line.winRate * 100).toFixed(0)}%</Text>
                      </Text>
                      <Text size="xs" visibleFrom="xs" style={{ color: SB.muted }}>
                        Implied: <Text span fw={700} style={{ color: SB.greenBright }}>{line.impliedProbability.toFixed(1)}%</Text>
                      </Text>
                    </Group>
                  </Box>
                </Group>

                {/* Odds button */}
                <Box
                  className="sb-odds-btn"
                  ta="center"
                  px="md"
                  style={{
                    backgroundColor: SB.oddsBtn,
                    border: `1px solid ${isFavorite ? 'rgba(255, 223, 27, 0.55)' : '#444'}`,
                    borderRadius: 4,
                    minWidth: 78,
                    height: 40,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    fw={900}
                    style={{
                      color: SB.yellow,
                      fontSize: 18,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {line.decimalOdds.toFixed(2)}
                  </Text>
                </Box>
              </Group>

              {/* Implied probability bar */}
              <Progress
                value={line.impliedProbability}
                size={3}
                radius={0}
                mt={8}
                color={isFavorite ? 'yellow' : 'teal'}
                style={{ backgroundColor: '#2a2a2a' }}
              />
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
}