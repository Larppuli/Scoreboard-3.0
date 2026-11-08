'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Container,
  Loader,
  Center,
  Stack,
  Tabs,
  Paper,
  Text,
  SegmentedControl,
} from '@mantine/core';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { useApp } from '@/app/providers/AppContext';
import { BetPositionCard } from '@/app/components/BetPosition';
import { PlacedBetCard } from '@/app/components/PlacedBet';
import { PlacedBet, FriendshipDoc } from '@/app/types';
import { UserBalanceSheet } from '../components/UserBalanceSheet';
import { CustomBet } from '../components/CustomBet';

type BetView = 'mine' | 'wins' | 'losses' | 'recent';

interface BetItem {
  bet: PlacedBet;
  ownerName: string;
  isMine: boolean;
  profitCents: number; // won: stake * (odds - 1), lost: -stake, other: 0
  createdAt: number;
  closedAt: number;
}

/** Net result in cents for a closed bet */
function profitFor(status: string, odds: number, stakeCents: number): number {
  const s = (status || '').toLowerCase();
  if (s === 'won') return Math.round(stakeCents * (odds - 1));
  if (s === 'lost') return -stakeCents;
  return 0;
}

const toDate = (value: any): Date =>
  value?.toDate?.() || (value ? new Date(value) : new Date(0));

export default function BettingPage() {
  const { user } = useAuth();

  const {
    userMap,
    userDoc,
    activeSeason,
    games,
    customBets,
    bets,
    loading: appLoading,
  } = useApp();

  const [activeTab, setActiveTab] = useState<string | null>('current');
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [betView, setBetView] = useState<BetView>('mine');

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  // Load accepted friendships for the current user
  useEffect(() => {
    async function loadFriends() {
      if (!user) return;
      try {
        const snap = await getDocs(
          collection(db, environment === 'development' ? 'friendships_dev' : 'friendships')
        );
        const ids: string[] = [];
        snap.forEach((d) => {
          const data = d.data() as FriendshipDoc;
          if (data.status !== 'accepted') return;
          if (data.senderId === user.id) ids.push(data.receiverId);
          else if (data.receiverId === user.id) ids.push(data.senderId);
        });
        setFriendIds(ids);
      } catch (err) {
        console.error('Failed to load friends', err);
      }
    }
    loadFriends();
  }, [user, environment]);

  // Every bet (regular + custom) from me and my friends, shaped for PlacedBetCard
  const allBetItems = useMemo<BetItem[]>(() => {
    const people = new Set(friendIds);
    if (user?.id) people.add(user.id);

    const regular: BetItem[] = (bets as any[])
      .filter((b) => people.has(b.userId))
      .map((b) => ({
        ownerName: b.userId === user?.id ? 'You' : userMap.get(b.userId) || 'Unknown',
        isMine: b.userId === user?.id,
        profitCents: profitFor(b.status, b.odds, b.stakeCents),
        createdAt: toDate(b.createdAt).getTime(),
        closedAt: toDate(b.settledAt || b.createdAt).getTime(),
        bet: {
          id: `r-${b.id}`,
          title: b.title,
          season: b.season,
          category: b.category,
          selectionLabel: b.selectionLabel,
          odds: b.odds,
          stakeCents: b.stakeCents,
          status: b.status || 'active',
          createdAt: toDate(b.createdAt),
          settledAt: b.settledAt?.toDate?.() || null,
        } as PlacedBet,
      }));

    const custom: BetItem[] = (customBets as any[])
      .filter((b) => people.has(b.createdBy))
      .map((b) => ({
        ownerName: b.createdBy === user?.id ? 'You' : userMap.get(b.createdBy) || 'Unknown',
        isMine: b.createdBy === user?.id,
        profitCents: profitFor(b.status, b.odds, b.stakeCents || 0),
        createdAt: toDate(b.createdAt).getTime(),
        closedAt: toDate(b.settledAt || b.createdAt).getTime(),
        bet: {
          id: `c-${b.id}`,
          title: `Who will win the next ${b.sport} match?`,
          season: 'Custom',
          category: 'Pitkäveto',
          selectionLabel:
            userMap.get(b.predictedWinnerId) || b.selectionLabel || 'Custom Pick',
          odds: b.odds,
          stakeCents: b.stakeCents || 0,
          status: b.status || 'active',
          createdAt: toDate(b.createdAt),
          participants: (b.participants || []).map((pId: string) => userMap.get(pId) || pId),
          settledAt: b.settledAt?.toDate?.() || null,
        } as PlacedBet,
      }));

    return [...regular, ...custom];
  }, [friendIds, bets, customBets, userMap, user?.id]);

  // "My bets": all my bets (also active ones), newest first.
  // Other views: closed bets from me and my friends.
  const visibleBets = useMemo(() => {
    if (betView === 'mine') {
      return allBetItems.filter((i) => i.isMine).sort((a, b) => b.createdAt - a.createdAt);
    }
    const closed = allBetItems.filter((i) => i.bet.status !== 'active');
    const won = closed.filter((i) => i.profitCents > 0);
    const lost = closed.filter((i) => i.profitCents < 0);
    if (betView === 'wins') return won.sort((a, b) => b.profitCents - a.profitCents);
    if (betView === 'losses') return lost.sort((a, b) => a.profitCents - b.profitCents);
    return closed.sort((a, b) => b.closedAt - a.closedAt);
  }, [allBetItems, betView]);

  if (appLoading || !userDoc) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const balanceCents = userDoc.balanceCents ?? 0;
  const lockedCents = userDoc.lockedCents ?? 0;

  const entityLabels: Record<string, string> = Object.fromEntries(userMap);

  // Used to check whether a futures bet is already placed in the current season
  const myBetsForSeasonCheck = allBetItems.filter((i) => i.isMine).map((i) => i.bet);

  const currentSeasonGames = activeSeason?.id
    ? games.filter((g) => g.seasonId === activeSeason.id)
    : [];

  const endDateInDays = activeSeason?.endDate
    ? Math.ceil((activeSeason.endDate.toDate().getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const emptyText: Record<BetView, string> = {
    mine: "You haven't placed any bets yet.",
    wins: 'No closed bets yet.',
    losses: 'No closed bets yet.',
    recent: 'No closed bets yet.',
  };

  return (
    <Container size={680} my={30} pt={40} pb={80}>
      {/* WALLET BANNER */}
      <UserBalanceSheet balanceCents={balanceCents} lockedCents={lockedCents} user={user} />

      {/* TABS */}
      <Tabs value={activeTab} onChange={setActiveTab} variant="outline" radius="md">
        <Tabs.List
          grow={false}
          mb="xl"
          style={{ display: 'flex', flexWrap: 'nowrap', overflowX: 'auto' }}
        >
          <Tabs.Tab value="current">Current Season</Tabs.Tab>
          <Tabs.Tab value="custom">Custom Bet</Tabs.Tab>
          <Tabs.Tab value="bets">Bets</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="current">
          <Stack gap="lg">
            {activeSeason ? (
              <BetPositionCard
                season={activeSeason?.name}
                positionId={`${activeSeason?.name.replace(/\s+/g, '-')}-mvp-overall`}
                title={`Who will be the champion of ${activeSeason?.name}?`}
                category="Futures"
                disabled={endDateInDays !== null && endDateInDays <= 5}
                endDate={activeSeason?.endDate?.toDate ? activeSeason.endDate.toDate().toISOString() : undefined}
                games={currentSeasonGames}
                betPlaced={myBetsForSeasonCheck.some((bet) => bet.season === activeSeason?.name && bet.category.toLowerCase().includes('futures') && bet.status === 'active')}
                userBalanceCents={balanceCents}
                entityLabels={entityLabels}
              />
            ) : (
              <Paper p="xl" radius="md" bg="dark.8" withBorder ta="center">
                <Text c="dimmed" size="sm">
                  No active season found. Please check back later.
                </Text>
              </Paper>
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="custom">
          <CustomBet
            games={games}
            userBalanceCents={balanceCents}
            onBetCreated={() => {
              setBetView('mine');
              setActiveTab('bets');
            }}
          />
        </Tabs.Panel>

        <Tabs.Panel value="bets">
          <Stack gap="md" mt="md">
            <SegmentedControl
              fullWidth
              value={betView}
              onChange={(v) => setBetView(v as BetView)}
              data={[
                { value: 'mine', label: 'My bets' },
                { value: 'wins', label: 'Biggest wins' },
                { value: 'losses', label: 'Biggest losses' },
                { value: 'recent', label: 'Most recent' },
              ]}
            />

            {visibleBets.length === 0 ? (
              <Center py="xl">
                <Text c="dimmed">{emptyText[betView]}</Text>
              </Center>
            ) : (
              visibleBets.map((item) => (
                <PlacedBetCard
                  key={item.bet.id}
                  bet={item.bet}
                  ownerName={betView === 'mine' ? undefined : item.ownerName}
                />
              ))
            )}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}