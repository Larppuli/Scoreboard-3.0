// app/games/new/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Container, Paper, Text, Button, Group, 
  Autocomplete, MultiSelect, Stack, Loader, Center, Alert, Select 
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc, serverTimestamp, Timestamp, query, where, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { IconBallFootball, IconMapPin, IconInfoCircle } from '@tabler/icons-react';
import { FriendshipDoc, User, Season, GameDoc, GameLocation } from '@/app/types';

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

        // 2. Fetch user details for accepted friends + include current user as default option
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const friendList: User[] = [];
        usersSnapshot.forEach((docSnap) => {
          const userData = docSnap.data() as any;
          if (docSnap.id === currentUser.uid || friendIds.includes(docSnap.id)) {
            friendList.push({ id: docSnap.id, ...userData });
          }
        });
        setFriends(friendList);

        // 3. Find the currently active season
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

        // 4. Fetch sports from the sports collection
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

  // Handle PWA Geolocation API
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
      // 1. Format sport name with starting letter capitalized
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      // 2. Check/Add sport to 'sports' collection if new
      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(db, 'sports', sportDocId);
      const sportSnap = await getDoc(sportDocRef);

      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, {
          name: formattedSport,
          createdAt: serverTimestamp(),
        });
      }

      // 3. Save the new game
      const gameRef = doc(collection(db, 'games'));
      const newGame: GameDoc = {
        sport: formattedSport,
        date: Timestamp.fromDate(values.date),
        location: values.location,
        participants: values.participantIds,
        winnerId: values.winnerId,
        seasonId: activeSeason.id,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp() as Timestamp,
      };

      await setDoc(gameRef, newGame);

      notifications.show({ color: 'green', title: 'Success', message: 'Game added to the season successfully!' });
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
      <Center h="100vh">
        <Loader size="lg" />
      </Center>
    );
  }

  const friendOptions = friends.map((f) => ({
    value: f.id,
    label: f.displayName + (f.id === currentUser?.uid ? ' (You)' : ''),
  }));

  const participantWinnerOptions = friends
    .filter((f) => form.values.participantIds.includes(f.id))
    .map((f) => ({
      value: f.id,
      label: f.displayName + (f.id === currentUser?.uid ? ' (You)' : ''),
    }));

  return (
    <Container size={480} my={50}>
      <Paper radius="md" p="xl" withBorder shadow="md">
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Alert 
              variant="light" 
              color={activeSeason ? 'blue' : 'yellow'} 
              title="Active Season Linkage" 
              icon={<IconInfoCircle size={18} />}
            >
              {activeSeason ? (
                <Text size="sm">
                  This game will be recorded under the active season: <b>{activeSeason.name}</b>
                </Text>
              ) : (
                <Text size="sm" c="red">
                  Warning: No active season found. Please seed or create an active season first.
                </Text>
              )}
            </Alert>

            <Autocomplete
              label="Sport"
              placeholder="Select or type a new sport"
              required
              size="md"
              data={sportOptions}
              {...form.getInputProps('sport')}
            />

            <DateInput
              label="Game Date"
              placeholder="Pick date"
              required
              size="md"
              maxDate={new Date()}
              {...form.getInputProps('date')}
            />

            <MultiSelect
              label="Participants"
              placeholder="Select players from your friends"
              required
              size="md"
              data={friendOptions}
              searchable
              clearable
              {...form.getInputProps('participantIds')}
            />

            <Select
              label="Winner"
              placeholder="Select match winner"
              required
              size="md"
              data={participantWinnerOptions}
              disabled={form.values.participantIds.length === 0}
              {...form.getInputProps('winnerId')}
            />

            <Stack gap={6}>
              <Text size="sm" fw={500}>Location</Text>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Coordinates: {form.values.locationText}
                </Text>
                <Button 
                  variant="light" 
                  size="xs" 
                  leftSection={<IconMapPin size={14} />}
                  loading={gettingLocation}
                  onClick={handleGetLocation}
                >
                  Get GPS Location
                </Button>
              </Group>
            </Stack>

            <Button 
              type="submit" 
              fullWidth 
              mt="xl" 
              size="md" 
              loading={submitting}
              disabled={!activeSeason}
              leftSection={<IconBallFootball size={18} />}
            >
              Save Game
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}