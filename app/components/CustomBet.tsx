'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  Text,
  Select,
  MultiSelect,
  Box,
  SimpleGrid,
  UnstyledButton,
  Group,
  Transition,
  NumberInput,
  Button,
  Stack,
  Alert,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { User, FriendshipDoc, GameDoc, CalculatedOdds, CustomBetComponentProps } from '@/app/types';
import { calculateOdds } from '@/lib/utils/calculateOdds';
import { IconAlertCircle } from '@tabler/icons-react';

/* ---------- Slightly Worn Pitkäveto palette (Subtle Vintage) ---------- */
const VINTAGE_RED = '#b3243c';
const VINTAGE_RED_SOFT = '#f7e3e7';
const VINTAGE_BLUE = '#234475';
const VINTAGE_PAPER = '#faf8f5';
const VINTAGE_INK = '#1a1a1a';

const STAKES = [50, 100, 250, 500, 1000];

const slipFont = '"Rajdhani", "Barlow Condensed", "Segoe UI", system-ui, sans-serif';
const monoFont = '"IBM Plex Mono", "Courier New", monospace';

function TickBox({
  label,
  marked,
  size = 18,
}: {
  label: string;
  marked: boolean;
  size?: number;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        border: `1.5px solid ${VINTAGE_RED}`,
        borderRadius: 2,
        background: marked ? VINTAGE_INK : '#fff',
        color: marked ? '#fff' : VINTAGE_RED,
        fontSize: 12,
        lineHeight: `${size}px`,
        textAlign: 'center',
        fontFamily: slipFont,
        fontWeight: 500,
        userSelect: 'none',
      }}
    >
      {label}
    </div>
  );
}

function SectionBar({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Group
      justify="space-between"
      px="sm"
      py={6}
      style={{ background: VINTAGE_RED, color: '#fff', fontFamily: slipFont, fontWeight: 700, letterSpacing: 0.5 }}
    >
      <span>{children}</span>
      {right}
    </Group>
  );
}

export function CustomBet({ games = [], userBalanceCents = 0, onBetCreated }: CustomBetComponentProps) {
  const { user: currentUser } = useAuth();

  const [friends, setFriends] = useState<User[]>([]);
  const [sportOptions, setSportOptions] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [stamp, setStamp] = useState('');
  const [stake, setStake] = useState<number>(10);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';
  const CUSTOM_BETS_COLLECTION = environment === 'development' ? 'custom_bets_dev' : 'custom_bets';
  const USERS_COLLECTION = environment === 'development' ? 'users_dev' : 'users';

  useEffect(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    setStamp(
      `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    );
  }, []);

  const form = useForm({
    initialValues: {
      sport: '',
      participantIds: [] as string[],
      predictedWinnerId: '',
    },
    validate: {
      sport: (val) => (!val ? 'Sport is required' : null),
      participantIds: (val) =>
        val.length < 2 ? 'Select at least 2 participants for the bet' : null,
      predictedWinnerId: (val, values) =>
        !val
          ? 'Predicted winner is required'
          : !values.participantIds.includes(val)
          ? 'Winner must be one of the participants'
          : null,
    },
  });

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

  const selectedWinnerOdds = form.values.predictedWinnerId
    ? oddsMap.get(form.values.predictedWinnerId) ||
      (form.values.participantIds.length > 0
        ? Number((0.92 / (1 / form.values.participantIds.length)).toFixed(2))
        : 2.0)
    : null;

  const payout = selectedWinnerOdds ? (stake * selectedWinnerOdds).toFixed(2) : '0.00';
  const stakeCents = stake * 100;
  const balanceEuros = userBalanceCents / 100;
  const canAfford = stakeCents <= userBalanceCents && stake > 0;

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser || !canAfford || !selectedWinnerOdds) return;

    setSubmitting(true);
    try {
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(
        db,
        environment === 'development' ? 'sports_dev' : 'sports',
        sportDocId
      );
      const sportSnap = await getDoc(sportDocRef);
      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, { name: formattedSport, createdAt: serverTimestamp() });
      }

      const customBetRef = doc(collection(db, CUSTOM_BETS_COLLECTION));
      const userDocRef = doc(db, USERS_COLLECTION, currentUser.id);

      const winnerFriend = friends.find((f) => f.id === values.predictedWinnerId);
      const winnerLabel = winnerFriend?.displayName || 'Custom Pick';
      const participantNames = values.participantIds.map((pId) => entityLabels[pId] || pId);

      const newCustomBet = {
        id: customBetRef.id,
        sport: formattedSport,
        participants: values.participantIds,
        predictedWinnerId: values.predictedWinnerId,
        odds: selectedWinnerOdds,
        stakeCents,
        createdBy: currentUser.id,
        status: 'active',
        createdAt: serverTimestamp(),
        settledAt: null,
      };

      await Promise.all([
        setDoc(customBetRef, newCustomBet),
        updateDoc(userDocRef, {
          balanceCents: increment(-stakeCents),
          lockedCents: increment(stakeCents),
        }),
      ]);

      if (onBetCreated) {
        onBetCreated({
          id: customBetRef.id,
          title: `${formattedSport}: Pitkäveto`,
          season: 'Custom',
          category: 'Custom Bet',
          selectionLabel: winnerLabel,
          odds: selectedWinnerOdds,
          stakeCents,
          status: 'active',
          createdAt: new Date(),
          participants: participantNames,
          settledAt: null,
        });
      }

      notifications.show({
        color: 'green',
        mt: 70,
        title: 'Success',
        message: 'Custom bet created successfully!',
      });

      form.reset();
    } catch (err) {
      console.error('Failed to create custom bet', err);
      notifications.show({
        color: 'red',
        mt: 70,
        title: 'Error',
        message: 'Failed to create custom bet.',
      });
    } finally {
      setSubmitting(false);
    }
  });

  const slipInputStyles = {
    label: {
      color: VINTAGE_RED,
      fontFamily: slipFont,
      fontWeight: 700,
      fontSize: 15,
      textTransform: 'uppercase' as const,
      letterSpacing: 0.5,
    },
    input: {
      background: '#fff',
      color: VINTAGE_INK,
      border: `1.5px solid ${VINTAGE_RED}`,
      borderRadius: 4,
      fontFamily: slipFont,
      fontSize: 16,
      fontWeight: 600,
    },
    pill: { background: VINTAGE_RED, color: '#fff', fontFamily: slipFont, fontWeight: 600 },
    dropdown: { border: `1.5px solid ${VINTAGE_RED}`, background: VINTAGE_PAPER },
    option: { fontFamily: slipFont, fontSize: 15, color: VINTAGE_INK },
    error: { fontFamily: slipFont },
  };

  const hasParticipants = form.values.participantIds.length > 0;

  return (
    <Box
      style={{
        background: VINTAGE_PAPER,
        maxWidth: 760,
        margin: '0 auto',
        boxShadow: '0 4px 18px rgba(0,0,0,0.25)',
        fontFamily: slipFont,
        color: VINTAGE_RED,
        border: '1px solid #d8d0c5',
      }}
    >
      <form onSubmit={handleSubmit}>
        <Box style={{ background: VINTAGE_BLUE, color: '#fff', textAlign: 'center', padding: '16px 16px 14px' }}>
          <div style={{ fontFamily: monoFont, fontSize: 11, opacity: 0.8, minHeight: 14 }}>
            {stamp && `LUOTU ${stamp}`}
          </div>
          <div
            style={{
              fontSize: 'clamp(32px, 8vw, 54px)',
              fontWeight: 800,
              letterSpacing: 2,
              lineHeight: 1.1,
              margin: '8px 0 6px',
              textTransform: 'uppercase',
            }}
          >
            Pitkäveto
          </div>
          <div style={{ fontFamily: monoFont, fontSize: 11, opacity: 0.8 }}>
            MERKITSE PANOS · SET UP A WAGER
          </div>
          <div style={{ textAlign: 'left', marginTop: 12, letterSpacing: 5, fontSize: 16, fontWeight: 500 }}>
            VEDONLYÖNTI
          </div>
        </Box>

        <Box p="md">
          <Box mb="lg">
            <SectionBar>LAJI • Sport</SectionBar>
            <Box p="sm" style={{ border: `1.5px solid ${VINTAGE_RED}`, borderTop: 'none', background: '#f5f1eb' }}>
              <Select
                placeholder="Select or type a sport"
                required
                size="md"
                data={sportOptions}
                styles={slipInputStyles}
                comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
                {...form.getInputProps('sport')}
              />
            </Box>
          </Box>

          <Box mb="lg">
            <SectionBar>OSALLISTUJAT • Participants</SectionBar>
            <Box p="sm" style={{ border: `1.5px solid ${VINTAGE_RED}`, borderTop: 'none', background: '#f5f1eb' }}>
              <MultiSelect
                placeholder="Select players involved in the bet"
                required
                size="md"
                data={friendOptions}
                searchable
                clearable
                styles={slipInputStyles}
                comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
                {...form.getInputProps('participantIds')}
              />
            </Box>
          </Box>

          <Transition mounted={hasParticipants} transition="fade-down" duration={220} timingFunction="ease">
            {(styles) => (
              <Box mb="lg" style={styles}>
                <SectionBar
                  right={
                    form.values.sport ? (
                      <span style={{ fontFamily: monoFont, fontSize: 11, fontWeight: 400 }}>
                        {sportSpecificGames.length} {form.values.sport} match(es)
                      </span>
                    ) : null
                  }
                >
                  VOITTAJA • Predicted Winner
                </SectionBar>

                <Box p="sm" style={{ border: `1.5px solid ${VINTAGE_RED}`, borderTop: 'none', background: '#f5f1eb' }}>
                  <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="md">
                    {participantCardsData.map((opt, idx) => {
                      const isSelected = form.values.predictedWinnerId === opt.id;
                      return (
                        <UnstyledButton
                          key={opt.id}
                          onClick={() => {
                            form.setFieldValue('predictedWinnerId', isSelected ? '' : opt.id);
                          }}
                          style={{
                            textAlign: 'left',
                            padding: 10,
                            border: `1.5px solid ${isSelected ? VINTAGE_RED : 'rgba(179, 36, 60, 0.25)'}`,
                            borderRadius: 4,
                            background: isSelected ? VINTAGE_RED_SOFT : '#fff',
                            cursor: 'pointer',
                            transition: 'background-color 0.15s ease, border-color 0.15s ease',
                          }}
                        >
                          <Group justify="space-between" align="center" mb={4}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: VINTAGE_RED }}>
                              KOHDE {idx + 1}
                            </span>
                            <TickBox label="" marked={isSelected} size={16} />
                          </Group>

                          <Text
                            truncate
                            style={{ fontFamily: slipFont, fontWeight: 700, color: VINTAGE_INK, fontSize: 16 }}
                            mb={8}
                          >
                            {opt.label}
                          </Text>

                          <Group justify="space-between" align="baseline">
                            <span style={{ fontSize: 12, color: VINTAGE_RED }}>
                              {(opt.probability * 100).toFixed(0)}%
                            </span>
                            <span
                              style={{
                                fontFamily: monoFont,
                                fontWeight: 700,
                                fontSize: 18,
                                color: VINTAGE_INK,
                              }}
                            >
                              {opt.odds.toFixed(2)}
                            </span>
                          </Group>
                        </UnstyledButton>
                      );
                    })}
                  </SimpleGrid>

                  {form.errors.predictedWinnerId && (
                    <Text mt="xs" style={{ color: VINTAGE_RED, fontWeight: 700, fontFamily: slipFont }}>
                      ▮ {form.errors.predictedWinnerId}
                    </Text>
                  )}
                </Box>
              </Box>
            )}
          </Transition>

          <Box>
            <SectionBar
              right={
                <span style={{ fontFamily: monoFont, fontSize: 12, fontWeight: 600 }}>
                  Return: €{payout}
                </span>
              }
            >
              PANOS • Stake & Odds
            </SectionBar>
            <Box p="sm" style={{ border: `1.5px solid ${VINTAGE_RED}`, borderTop: 'none', background: '#f5f1eb' }}>
              <Stack gap="md">
                {!canAfford && (
                  <Alert
                    variant="light"
                    color="red"
                    title="Insufficient Balance"
                    icon={<IconAlertCircle size={16} />}
                    radius="sm"
                  >
                    Your stake exceeds your available balance (€{balanceEuros.toFixed(2)}).
                  </Alert>
                )}

                <Group justify="space-between" align="center">
                  <div>
                    <div style={{ fontSize: 13, color: VINTAGE_RED, fontWeight: 600 }}>Kerroin • Odds</div>
                    <div style={{ fontFamily: monoFont, fontSize: 26, fontWeight: 700, color: VINTAGE_INK }}>
                      {selectedWinnerOdds ? selectedWinnerOdds.toFixed(2) : '—'}
                    </div>
                  </div>

                  <Group gap={6}>
                    {STAKES.map((amt) => {
                      const exceedsBalance = amt * 100 > userBalanceCents;
                      return (
                        <Button
                          key={amt}
                          size="xs"
                          disabled={exceedsBalance}
                          variant={stake === amt ? 'filled' : 'outline'}
                          color={stake === amt ? 'dark' : 'gray'}
                          onClick={() => setStake(amt)}
                          radius="sm"
                          style={{
                            borderColor: VINTAGE_RED,
                            backgroundColor: stake === amt ? VINTAGE_RED : 'transparent',
                            color: stake === amt ? '#fff' : VINTAGE_RED,
                            fontFamily: monoFont,
                            fontWeight: 700,
                            opacity: exceedsBalance ? 0.4 : 1,
                          }}
                        >
                          €{amt}
                        </Button>
                      );
                    })}
                  </Group>

                  <NumberInput
                    size="sm"
                    min={1}
                    max={balanceEuros}
                    value={stake}
                    onChange={(val) => setStake(Number(val) || 0)}
                    style={{ width: '100px' }}
                    styles={{
                      input: {
                        fontWeight: 700,
                        fontFamily: monoFont,
                        borderColor: VINTAGE_RED,
                        color: VINTAGE_INK,
                        backgroundColor: VINTAGE_PAPER,
                      },
                    }}
                  />
                </Group>

                <Button
                  type="submit"
                  fullWidth
                  disabled={submitting || !selectedWinnerOdds || !canAfford}
                  loading={submitting}
                  style={{
                    background: VINTAGE_RED,
                    color: '#fff',
                    padding: '10px',
                    fontFamily: slipFont,
                    fontWeight: 800,
                    fontSize: 18,
                    letterSpacing: 1,
                    textTransform: 'uppercase',
                    borderRadius: 3,
                    border: `2px solid ${VINTAGE_RED}`,
                    opacity: submitting || !selectedWinnerOdds || !canAfford ? 0.5 : 1,
                    cursor: submitting || !selectedWinnerOdds || !canAfford ? 'not-allowed' : 'pointer',
                  }}
                >
                  {submitting
                    ? 'Lähetetään…'
                    : !canAfford
                    ? 'Insufficient Funds'
                    : `CREATE CUSTOM BET`}
                </Button>
              </Stack>
            </Box>
          </Box>
        </Box>
      </form>
    </Box>
  );
}