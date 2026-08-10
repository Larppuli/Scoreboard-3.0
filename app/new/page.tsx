// app/games/new/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Container, Paper, Text, Button, Group, 
  Autocomplete, MultiSelect, Stack, Loader, Center, Alert, Select, ThemeIcon, Box, Title 
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc, serverTimestamp, Timestamp, query, where, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { 
  IconBallFootball, IconMapPin, IconInfoCircle, 
  IconTrophy, IconPlus 
} from '@tabler/icons-react';
import { FriendshipDoc, User, Season, GameDoc, GameLocation } from '@/app/types';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';

export default function NewGamePage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();

  const [friends, setFriends] = useState<User[]>([]);
  const [activeSeason, setActiveSeason] = useState<Season | null>(null);
  const [sportOptions, setSportOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);

  const form = useForm({
    initialValues: {
      sport: '',
      date: new Date(),
      participantIds: [] as string[],
      winnerId: '',
      location: { lat: 0, lng: 0 } as GameLocation,
      locationText: 'Not set',
    },
    validate: {
      sport: (value) => (!value ? 'Sport is required' : null),
      date: (value) => (!value ? 'Date is required' : null),
      participantIds: (value) => (value.length < 2 ? 'Select at least 2 participants for the game' : null),
      winnerId: (value, values) => (!value ? 'Winner is required' : !values.participantIds.includes(value) ? 'Winner must be one of the participants' : null),
    },
  });

  useEffect(() => {
    async function fetchInitialData() {
      if (!currentUser) return;
      try {
        // 1. Fetch friendships involving current user
        const friendshipsSnapshot = await getDocs(collection(db, 'friendships'));
        const friendIds: string[] = [];
        
        friendshipsSnapshot.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.status === 'accepted') {
            if (data.senderId === currentUser.uid) {
              friendIds.push(data.receiverId);
            } else if (data.receiverId === currentUser.uid) {
              friendIds.push(data.senderId);
            }
          }
        });

        // 2. Fetch user details for accepted friends + include current user
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const friendList: User[] = [];
        usersSnapshot.forEach((docSnap) => {
          const userData = docSnap.data() as any;
          if (docSnap.id === currentUser.uid || friendIds.includes(docSnap.id)) {
            friendList.push({ id: docSnap.id, ...userData });
          }
        });
        setFriends(friendList);

        // 3. Find active season
        const seasonsRef = collection(db, 'seasons');
        const q = query(seasonsRef, where('status', '==', 'active'));
        const seasonSnapshot = await getDocs(q);

        let foundSeason: Season | null = null;
        seasonSnapshot.forEach((docSnap) => {
          if (!foundSeason) {
            foundSeason = { id: docSnap.id, ...(docSnap.data() as any) };
          }
        });
        setActiveSeason(foundSeason);

        // 4. Fetch sports from 'sports' collection
        const sportsSnapshot = await getDocs(collection(db, 'sports'));
        const sportsList: string[] = [];
        sportsSnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name) {
            sportsList.push(data.name);
          }
        });
        
        setSportOptions(sportsList);

      } catch (err) {
        console.error('Failed to load initial data', err);
        notifications.show({ color: 'red', title: 'Error', message: 'Failed to load initial form data.' });
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchInitialData();
    }
  }, [currentUser, authLoading]);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      notifications.show({ color: 'red', title: 'Error', message: 'Geolocation is not supported by your browser.' });
      return;
    }

    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        form.setFieldValue('location', { lat, lng });
        form.setFieldValue('locationText', `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        setGettingLocation(false);
        notifications.show({ color: 'green', title: 'Success', message: 'Location acquired successfully!' });
      },
      (error) => {
        console.error('Geolocation error:', error);
        setGettingLocation(false);
        notifications.show({ color: 'red', title: 'Error', message: 'Unable to retrieve your location.' });
      },
      { enableHighAccuracy: true }
    );
  };

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser) return;

    if (!activeSeason) {
      notifications.show({ color: 'red', title: 'Error', message: 'Cannot add a game without an active season.' });
      return;
    }

    setSubmitting(true);

    try {
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      // Check/Add sport to 'sports' collection if new
      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(db, 'sports', sportDocId);
      const sportSnap = await getDoc(sportDocRef);

      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, {
          name: formattedSport,
          createdAt: serverTimestamp(),
        });
      }

      // Save new game
      const gameRef = doc(collection(db, 'games'));

      console.log('Saving new game with data:', values)
      const newGame: GameDoc = {
        sport: formattedSport,
        date: Timestamp.fromDate(new Date(values.date)),
        location: values.location,
        participants: values.participantIds,
        winnerId: values.winnerId,
        seasonId: activeSeason.id,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp() as Timestamp,
      };

      await setDoc(gameRef, newGame);

      notifications.show({ color: 'green', title: 'Success', message: 'Game logged successfully!' });
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to create game', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to save game.' });
    } finally {
      setSubmitting(false);
    }
  });

  if (authLoading || loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  const friendOptions = friends.map((f) => ({
    value: f.id,
    label: (f.displayName || 'Unknown') + (f.id === currentUser?.uid ? ' (You)' : ''),
  }));

  const participantWinnerOptions = friends
    .filter((f) => form.values.participantIds.includes(f.id))
    .map((f) => ({
      value: f.id,
      label: (f.displayName || 'Unknown') + (f.id === currentUser?.uid ? ' (You)' : ''),
    }));

  return (
    <Container size={520} my={30} pb={80}>


      {/* Main Card */}
      <Paper 
        radius="lg" 
        p="xl" 
        withBorder 
        bg="var(--mantine-color-dark-8)" 
        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
      >
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            {/* Header */}
            <Group gap="sm" mb={4}>
              <ThemeIcon color="blue" variant="light" size={40} radius="md">
                <IconPlus size={22} />
              </ThemeIcon>
              <div>
                <Title order={3} c="white" fw={800}>Log New Match</Title>
                <Text size="xs" c="dimmed">Record game results to update season rankings</Text>
              </div>
            </Group>

            {/* Active Season Linkage Indicator */}
            <Alert 
              variant="light" 
              color={activeSeason ? 'blue' : 'red'} 
              icon={<IconInfoCircle size={18} />}
              style={{ backgroundColor: activeSeason ? 'rgba(34, 139, 230, 0.08)' : undefined }}
            >
              {activeSeason ? (
                <Text size="xs" fw={500}>
                  Recording under active season: <b style={{ color: 'white' }}>{activeSeason.name}</b>
                </Text>
              ) : (
                <Text size="xs" c="red.4" fw={600}>
                  No active season found. Please activate or seed a season first.
                </Text>
              )}
            </Alert>

            {/* Sport Selection */}
            <Autocomplete
              label="Sport"
              placeholder="Select or type a sport"
              required
              size="sm"
              data={sportOptions}
              leftSection={<IconBallFootball size={16} color="var(--mantine-color-blue-4)" />}
              {...form.getInputProps('sport')}
              comboboxProps={{ transitionProps: { transition: 'scale-y', duration: 200 } }}
            />

            {/* Date Selection */}
            <DateInput
              label="Game Date"
              placeholder="Pick date"
              required
              size="sm"
              maxDate={new Date()}
              {...form.getInputProps('date')}
            />

            {/* Participants Selection */}
            <MultiSelect
              label="Participants"
              placeholder="Select players from your friends"
              required
              size="sm"
              data={friendOptions}
              searchable
              clearable
              {...form.getInputProps('participantIds')}
              comboboxProps={{ transitionProps: { transition: 'scale-y', duration: 200 } }}
            />

            {/* Winner Selection */}
            <Select
              label="Winner"
              placeholder="Select match winner"
              required
              size="sm"
              data={participantWinnerOptions}
              disabled={form.values.participantIds.length === 0}
              leftSection={<IconTrophy size={16} style={{ color: '#ffd43b' }} />}
              {...form.getInputProps('winnerId')}
              comboboxProps={{ transitionProps: { transition: 'scale-y', duration: 200 } }}
            />

            {/* GPS Location Box */}
            <Box 
              p="xs" 
              px="sm"
              mt={4}
              style={{ 
                borderRadius: 'var(--mantine-radius-md)',
                backgroundColor: 'var(--mantine-color-dark-9)',
                border: '1px solid var(--mantine-color-dark-6)'
              }}
            >
              <Group justify="space-between" align="center">
                <Stack gap={2}>
                  <Text size="10px" tt="uppercase" fw={700} c="dimmed">
                    Match Coordinates
                  </Text>
                  <Text size="xs" fw={600} c="gray.3">
                    {form.values.locationText}
                  </Text>
                </Stack>
                <Button 
                  variant="light" 
                  color="blue"
                  size="xs" 
                  leftSection={<IconMapPin size={14} />}
                  loading={gettingLocation}
                  onClick={handleGetLocation}
                >
                  Acquire GPS
                </Button>
              </Group>
            </Box>

            {/* Submit Button */}
            <Button 
              type="submit" 
              fullWidth 
              mt="md" 
              size="md" 
              radius="md"
              loading={submitting}
              disabled={!activeSeason}
              leftSection={<IconBallFootball size={18} />}
              style={{ fontWeight: 600 }}
            >
              Save Game
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}