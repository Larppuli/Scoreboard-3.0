'use client';

import { useEffect, useState, useMemo } from 'react';
import { 
  Card, Text, Group, Button, Stack, NumberInput, 
  UnstyledButton, Paper, SimpleGrid, Badge, Collapse, Select, MultiSelect 
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc, getDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { IconTrophy, IconCheck } from '@tabler/icons-react';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { User, FriendshipDoc, CalculatedOdds, CustomBetComponentProps, PlacedBet } from '@/app/types';
import { calculateOdds } from '@/lib/utils/calculateOdds';

const STAKES = [50, 100, 250, 500, 1000];

const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || process.env.NODE_ENV;
const CUSTOM_BETS_COLLECTION = environment === 'development' ? 'custom_bets_dev' : 'custom_bets';
const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';

export function CustomBet({ games = [], userBalanceCents = 0, onBetCreated }: CustomBetComponentProps) {
  const { user: currentUser } = useAuth();
  const [friends, setFriends] = useState<User[]>([]);
  const [sportOptions, setSportOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [stake, setStake] = useState<number>(10);

  const form = useForm({
    initialValues: {
      sport: '',
      participantIds: [] as string[],
      predictedWinnerId: '',
    },
    validate: {
      sport: (val) => (!val ? 'Sport is required' : null),
      participantIds: (val) => (val.length < 2 ? 'Select at least 2 participants' : null),
      predictedWinnerId: (val, values) => (!val ? 'Winner required' : !values.participantIds.includes(val) ? 'Invalid winner' : null),
    },
  });

  // Automatically clear predicted winner if they are no longer in participantIds
  useEffect(() => {
    if (form.values.predictedWinnerId && !form.values.participantIds.includes(form.values.predictedWinnerId)) {
      form.setFieldValue('predictedWinnerId', '');
    }
  }, [form.values.participantIds, form.values.predictedWinnerId]);

  useEffect(() => {
    async function fetchData() {
      if (!currentUser) return;
      try {
        const friendshipsSnap = await getDocs(
          collection(db, environment === 'development' ? 'friendships_dev' : 'friendships')
        );
        const friendIds: string[] = [];

        friendshipsSnap.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.status === 'accepted') {
            if (data.senderId === currentUser.id) {
              friendIds.push(data.receiverId);
            } else if (data.receiverId === currentUser.id) {
              friendIds.push(data.senderId);
            }
          }
        });

        const usersSnap = await getDocs(collection(db, USERS_COLLECTION));
        const friendList: User[] = [];
        usersSnap.forEach((docSnap) => {
          const userData = docSnap.data() as any;
          if (docSnap.id === currentUser.id || friendIds.includes(docSnap.id)) {
            friendList.push({ id: docSnap.id, ...userData });
          }
        });
        setFriends(friendList);

        const sportsSnap = await getDocs(
          collection(db, environment === 'development' ? 'sports_dev' : 'sports')
        );
        const sportsList: string[] = [];
        sportsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name) sportsList.push(data.name);
        });
        setSportOptions(sportsList);
      } catch (err) {
        console.error('Failed to load bet form data', err);
      }
    }

    fetchData();
  }, [currentUser, environment, USERS_COLLECTION]);

  const entityLabels = useMemo(() => {
    const labelsMap: Record<string, string> = {};
    friends.forEach((f) => {
      labelsMap[f.id] = f.displayName || 'Unknown';
    });
    return labelsMap;
  }, [friends]);

  const sportSpecificGames = useMemo(() => {
    if (!form.values.sport?.trim()) return [];
    const selectedSportClean = form.values.sport.trim().toLowerCase();
    return games.filter((g) => g.sport?.trim().toLowerCase() === selectedSportClean);
  }, [games, form.values.sport]);

  const calculatedOddsList = useMemo<CalculatedOdds[]>(() => {
    if (form.values.participantIds.length < 2) return [];
    return calculateOdds(sportSpecificGames, undefined, {
      entityLabels,
      K: 3,
      temperature: 0.35,
    });
  }, [sportSpecificGames, form.values.participantIds, entityLabels]);

  const oddsMap = useMemo(() => {
    const map = new Map<string, number>();
    calculatedOddsList.forEach((item) => map.set(item.id, item.odds));
    return map;
  }, [calculatedOddsList]);

  const probabilityMap = useMemo(() => {
    const map = new Map<string, number>();
    calculatedOddsList.forEach((item) => map.set(item.id, item.probability));
    return map;
  }, [calculatedOddsList]);

  const friendOptions = friends.map((f) => ({
    value: f.id,
    label: (f.displayName || 'Unknown') + (f.id === currentUser?.id ? ' (You)' : ''),
  }));

  const participantCardsData = useMemo(() => {
    const numParticipants = form.values.participantIds.length;
    const defaultProb = numParticipants > 0 ? 1 / numParticipants : 0.5;
    const defaultOdds = numParticipants > 0 ? Number((0.92 / defaultProb).toFixed(2)) : 2.0;

    return form.values.participantIds.map((pId) => {
      const friend = friends.find((f) => f.id === pId);
      const name = friend?.displayName || 'Unknown';
      const isYou = pId === currentUser?.id ? ' (You)' : '';

      const odds = oddsMap.get(pId) ?? defaultOdds;
      const prob = probabilityMap.get(pId) ?? defaultProb;

      return {
        id: pId,
        label: `${name}${isYou}`,
        odds,
        probability: prob,
      };
    });
  }, [form.values.participantIds, friends, currentUser?.id, oddsMap, probabilityMap]);

  const selectedWinnerId = form.values.predictedWinnerId;
  const selectedWinnerOption = participantCardsData.find((o) => o.id === selectedWinnerId);
  const stakeCents = stake * 100;
  const canAfford = stakeCents <= userBalanceCents && stake > 0;
  const payout = selectedWinnerOption ? (stake * selectedWinnerOption.odds).toFixed(2) : '0.00';

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser || !selectedWinnerOption || !canAfford) return;
    setLoading(true);

    try {
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(db, environment === 'development' ? 'sports_dev' : 'sports', sportDocId);
      const sportSnap = await getDoc(sportDocRef);
      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, { name: formattedSport, createdAt: serverTimestamp() });
      }

      const customBetRef = doc(collection(db, CUSTOM_BETS_COLLECTION));
      const userDocRef = doc(db, USERS_COLLECTION, currentUser.id);

      const participantNames = values.participantIds.map((pId) => entityLabels[pId] || pId);

      const newCustomBet = {
        id: customBetRef.id,
        sport: formattedSport,
        participants: values.participantIds,
        predictedWinnerId: values.predictedWinnerId,
        odds: selectedWinnerOption.odds,
        stakeCents,
        createdBy: currentUser.id,
        status: 'active',
        createdAt: serverTimestamp(),
        settledAt: null,
      };

      // 1. Store bet document in Firestore
      // 2. Lock balance in Firestore user document
      await Promise.all([
        setDoc(customBetRef, newCustomBet),
        updateDoc(userDocRef, {
          balanceCents: increment(-stakeCents),
          lockedCents: increment(stakeCents),
        }),
      ]);

      // 3. Trigger parent callback
      if (onBetCreated) {
        onBetCreated({
          id: customBetRef.id,
          title: `${formattedSport}: Pitkäveto`,
          season: 'Custom',
          category: 'Custom Bet',
          selectionLabel: selectedWinnerOption.label,
          odds: selectedWinnerOption.odds,
          stakeCents,
          status: 'active',
          createdAt: new Date(),
          participants: participantNames,
          settledAt: null,
        });
      }

      form.reset();
    } catch (error) {
      console.error('Failed to create custom bet:', error);
      notifications.show({
        color: 'red',
        title: 'Error',
        message: 'Failed to create custom bet.',
      });
    } finally {
      setLoading(false);
    }
  });

  return (
    <Card 
      withBorder 
      p="lg" 
      radius="lg" 
      bg="dark.8" 
      style={{ 
        borderColor: 'var(--mantine-color-dark-5)',
      }}
    >
      <form onSubmit={handleSubmit}>
        <Group justify="space-between" align="center" mb="md">
          <Group gap="sm" align="center">
            <IconTrophy size={20} color="#14d68f" />
            <Text fw={700} c="white" size="md">Create Custom Wager</Text>
          </Group>
          <Badge variant="light" color="green" size="sm">
            Custom Bet
          </Badge>
        </Group>

        {/* INPUT SELECTORS */}
        <Stack gap="sm" mb="md">
          <Select
            label="Sport"
            placeholder="Select or type a sport"
            required
            size="sm"
            data={sportOptions}
            comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
            {...form.getInputProps('sport')}
          />
          <MultiSelect
            label="Participants"
            placeholder="Select players involved in the bet"
            required
            size="sm"
            data={friendOptions}
            searchable
            clearable
            comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
            {...form.getInputProps('participantIds')}
          />
        </Stack>

        {participantCardsData.length === 0 ? (
          <Text size="sm" c="dimmed" ta="center" py="md">Select at least 2 participants to set up odds.</Text>
        ) : (
          <SimpleGrid cols={{ base: 2, sm: 3, md: 3 }} spacing="sm">
            {participantCardsData.map((opt) => {
              const isSelected = selectedWinnerId === opt.id;
              return (
                <UnstyledButton
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    form.setFieldValue('predictedWinnerId', isSelected ? '' : opt.id);
                  }}
                  py="sm"
                  px="md"
                  style={{
                    borderRadius: '8px',
                    border: isSelected ? '1.5px solid #14d68f' : '1px solid var(--mantine-color-dark-4)',
                    backgroundColor: isSelected ? 'rgba(20, 214, 143, 0.15)' : 'var(--mantine-color-dark-7)',
                    position: 'relative',
                    cursor: 'pointer',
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
                    <Text size="xs" c="dimmed">{(opt.probability * 100).toFixed(0)}%</Text>
                    <Text size="md" fw={800} c={isSelected ? '#14d68f' : 'yellow.4'} style={{ fontFamily: 'monospace' }}>
                      {opt.odds.toFixed(2)}
                    </Text>
                  </Group>
                </UnstyledButton>
              );
            })}
          </SimpleGrid>
        )}

        <Collapse expanded={!!selectedWinnerOption}>
          {selectedWinnerOption && (
            <Paper p="sm" radius="md" bg="dark.9" withBorder mt="md" style={{ borderColor: '#14d68f' }}>
              <Stack gap="sm">
                <Group justify="space-between" align="center">
                  <Text size="sm" fw={600} c="white">
                    <span style={{ color: '#14d68f' }}>{selectedWinnerOption.label}</span> (@{selectedWinnerOption.odds.toFixed(2)})
                  </Text>
                  <Text fw={800} c="green.4" size="sm" style={{ fontFamily: 'monospace' }}>
                    Return: €{payout}
                  </Text>
                </Group>

                <Group justify="space-between" align="center" gap="sm">
                  <Group gap={6}>
                    {STAKES.map((amt) => {
                      const exceedsBalance = amt * 100 > userBalanceCents;
                      return (
                        <Button
                          key={amt}
                          size="xs"
                          disabled={exceedsBalance}
                          variant={stake === amt ? 'filled' : 'outline'}
                          color={stake === amt ? 'green' : 'dark'}
                          onClick={() => setStake(amt)}
                          radius="sm"
                          style={{ opacity: exceedsBalance ? 0.4 : 1 }}
                        >
                          €{amt}
                        </Button>
                      );
                    })}
                  </Group>

                  <NumberInput
                    size="sm"
                    min={1}
                    value={stake}
                    onChange={(val) => setStake(Number(val) || 0)}
                    style={{ width: '90px' }}
                    styles={{ input: { fontWeight: 700 } }}
                  />

                  <Button 
                    type="submit"
                    color="green" 
                    size="sm"
                    fw={700}
                    radius="sm"
                    loading={loading}
                    disabled={!canAfford}
                  >
                    {canAfford ? `Bet €${stake}` : 'No funds'}
                  </Button>
                </Group>
              </Stack>
            </Paper>
          )}
        </Collapse>
      </form>
    </Card>
  );
}