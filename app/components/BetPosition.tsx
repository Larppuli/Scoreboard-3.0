'use client';

import { useState } from 'react';
import { 
  Card, Text, Group, Button, Stack, NumberInput, 
  UnstyledButton, Paper, SimpleGrid, Badge, Collapse, Alert 
} from '@mantine/core';
import { IconTrophy, IconCheck, IconAlertCircle, IconLock } from '@tabler/icons-react';
import { addDoc, collection, doc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useApp } from '@/app/providers/AppContext';
import { BetPositionCardProps, PlacedBet } from "@/app/types";
import { calculateOdds } from "@/lib/utils/calculateOdds";

const STAKES = [50, 100, 250, 500, 1000];

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || process.env.NODE_ENV;
const BETS_COLLECTION = environment === 'development' ? 'bets_dev' : 'bets';
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';

export function BetPositionCard({ 
  positionId, 
  title, 
  season,
  betPlaced: betPlacedProp,
  category, 
  endDate,
  games,
  disabled = false, 
  entityLabels = {},
  onPlaceBet 
}: BetPositionCardProps) {
  // 1. Consume userDoc and bets from global AppContext
  const { userDoc, bets } = useApp();
  
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [stake, setStake] = useState<number>(10);
  const [loading, setLoading] = useState(false);

  // 2. Real-time balance and user ID straight from context
  const userBalanceCents = userDoc?.balanceCents ?? 0;
  const userId = userDoc?.id;

  // 3. Check if an active bet exists for this position via AppContext
  const hasActiveBet = bets.some(
    (b: any) => 
      b.userId === userId && 
      (b.positionId === positionId || b.season === season) && 
      (b.status || 'active') === 'active'
  );
  const betPlaced = betPlacedProp ?? hasActiveBet;

  const options = calculateOdds(games, endDate, { entityLabels });
  const selectedOption = options.find((o) => o.id === selectedOptionId);
  const stakeCents = stake * 100;
  const canAfford = stakeCents <= userBalanceCents && stake > 0;
  const payout = selectedOption ? (stake * selectedOption.odds).toFixed(2) : '0.00';

  const handleSubmit = async () => {
    if (disabled || !selectedOption || !userId || !canAfford) return;
    setLoading(true);

    try {
      const newBet: Omit<PlacedBet, 'id'> & {
        userId: string;
        positionId: string;
        selectionId: string;
        createdAt: any;
      } = {
        userId,
        positionId,
        title,
        season,
        category,
        selectionId: selectedOption.id,
        selectionLabel: selectedOption.label,
        odds: selectedOption.odds,
        stakeCents,
        status: 'active',
        createdAt: serverTimestamp(),
      };

      // 1. Store bet document in Firestore
      await addDoc(collection(db, BETS_COLLECTION), newBet);

      // 2. Lock balance in Firestore user document (real-time onSnapshot in AppProvider updates UI instantly)
      const userDocRef = doc(db, USERS_COLLECTION, userId);
      await updateDoc(userDocRef, {
        balanceCents: increment(-stakeCents),
        lockedCents: increment(stakeCents),
      });

      // 3. Trigger parent callback if provided
      if (onPlaceBet) {
        await onPlaceBet(positionId, selectedOption.id, stakeCents, {
          id: '',
          title,
          season,
          category,
          selectionLabel: selectedOption.label,
          odds: selectedOption.odds,
          stakeCents,
          status: 'active',
          createdAt: new Date(),
        });
      }

      setSelectedOptionId(null);
    } catch (error) {
      console.error('Failed to place bet:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card 
      withBorder 
      p="lg" 
      radius="lg" 
      bg="dark.8" 
      style={{ 
        borderColor: 'var(--mantine-color-dark-5)',
        opacity: disabled ? 0.75 : 1,
      }}
    >
      <Group justify="space-between" align="center" mb="sm">
        <Group gap="sm" align="center">
          <IconTrophy size={20} color={disabled ? 'gray' : '#14d68f'} />
          <Text fw={700} c="white" size="md">{title}</Text>
        </Group>
        <Badge variant="light" color={disabled ? 'gray' : betPlaced ? 'yellow' : 'green'} size="sm">
          {disabled ? 'Market Closed' : betPlaced ? 'Active Bet Placed' : category}
        </Badge>
      </Group>

      {/* Warning banner when betting is disabled */}
      {disabled && (
        <Alert 
          variant="light" 
          color="gray" 
          title="Betting Closed" 
          icon={<IconLock size={16} />}
          mb="md"
          radius="md"
        >
          No betting allowed less than 5 days before the season ends.
        </Alert>
      )}

      {/* Warning banner when user already has an active bet on this position */}
      {!disabled && betPlaced && (
        <Alert 
          variant="light" 
          color="yellow" 
          title="Bet Already Placed" 
          icon={<IconAlertCircle size={16} />}
          mb="md"
          radius="md"
        >
          You already have a bet placed on this market. You can place another wager if you wish to adjust or increase your position.
        </Alert>
      )}

      {options.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">No participants found.</Text>
      ) : (
        <SimpleGrid cols={{ base: 2, sm: 3, md: 3 }} spacing="sm">
          {options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            return (
              <UnstyledButton
                key={opt.id}
                disabled={disabled}
                onClick={() => {
                  if (!disabled) {
                    setSelectedOptionId(prev => prev === opt.id ? null : opt.id);
                  }
                }}
                py="sm"
                px="md"
                style={{
                  borderRadius: '8px',
                  border: isSelected ? '1.5px solid #14d68f' : '1px solid var(--mantine-color-dark-4)',
                  backgroundColor: isSelected ? 'rgba(20, 214, 143, 0.15)' : 'var(--mantine-color-dark-7)',
                  position: 'relative',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.6 : 1,
                }}
              >
                {isSelected && (
                  <div style={{ position: 'absolute', top: 6, right: 6, color: '#14d68f' }}>
                    <IconCheck size={14} stroke={3} />
                  </div>
                )}
                <Text size="sm" fw={600} c={isSelected ? 'white' : 'gray.2'} truncate pr={16}>
                  {opt.label}
                </Text>
                <Group justify="space-between" align="baseline" mt={4}>
                  <Text size="xs" c="dimmed">{((opt.probability || 0) * 100).toFixed(0)}%</Text>
                  <Text size="md" fw={800} c={isSelected ? '#14d68f' : 'yellow.4'} style={{ fontFamily: 'monospace' }}>
                    {opt.odds.toFixed(2)}
                  </Text>
                </Group>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
      )}

      <Collapse expanded={!disabled && !!selectedOption}>
        {selectedOption && (
          <Paper p="sm" radius="md" bg="dark.9" withBorder mt="md" style={{ borderColor: '#14d68f' }}>
            <Stack gap="sm">
              <Group justify="space-between" align="center">
                <Text size="sm" fw={600} c="white">
                  <span style={{ color: '#14d68f' }}>{selectedOption.label}</span> (@{selectedOption.odds.toFixed(2)})
                </Text>
                <Text fw={800} c="green.4" size="sm" style={{ fontFamily: 'monospace' }}>
                  Return: €{payout}
                </Text>
              </Group>

              <Group justify="space-between" align="center" gap="sm">
                <Group gap={6}>
                  {STAKES.map((amt) => (
                    <Button
                      key={amt}
                      size="xs"
                      disabled={disabled}
                      variant={stake === amt ? 'filled' : 'outline'}
                      color={stake === amt ? 'green' : 'dark'}
                      onClick={() => setStake(amt)}
                      radius="sm"
                    >
                      €{amt}
                    </Button>
                  ))}
                </Group>

                <NumberInput
                  size="sm"
                  min={1}
                  disabled={disabled}
                  value={stake}
                  onChange={(val) => setStake(Number(val) || 0)}
                  style={{ width: '90px' }}
                  styles={{ input: { fontWeight: 700 } }}
                />

                <Button 
                  color="green" 
                  size="sm"
                  fw={700}
                  radius="sm"
                  loading={loading}
                  disabled={disabled || !canAfford}
                  onClick={handleSubmit}
                >
                  {disabled ? 'Disabled' : canAfford ? `Bet €${stake}` : 'No funds'}
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}
      </Collapse>
    </Card>
  );
}