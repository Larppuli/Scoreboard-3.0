'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { 
  Container, Paper, Text, Button, Group, 
  Autocomplete, MultiSelect, Stack, Loader, Center, Alert, Select, ThemeIcon, Box, Title, Modal 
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
  IconTrophy, IconPlus, IconWorld, IconLock 
} from '@tabler/icons-react';
import { FriendshipDoc, User, Season, GameDoc, GameLocation } from '@/app/types';
import { evaluateCustomBets } from '@/lib/utils/checkCustomBets';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import MapPicker from '@/app/components/MapPicker';

export default function NewGamePage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();

  const [friends, setFriends] = useState<User[]>([]);
  const [activeSeason, setActiveSeason] = useState<Season | null>(null);
  const [sportOptions, setSportOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [mapModalOpened, setMapModalOpened] = useState(false);
  const [userPermissions, setUserPermissions] = useState({ canEdit: false, isAdmin: false });

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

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
        // Fetch current user document to verify permissions
        const userDocRef = doc(db, environment === 'development' ? 'users_dev' : 'users', currentUser.id);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const uData = userSnap.data();
          setUserPermissions({
            canEdit: uData.permissions?.canEdit ?? false,
            isAdmin: uData.isAdmin ?? false,
          });
        }

        const friendshipsSnapshot = await getDocs(collection(db, environment === 'development' ? 'friendships_dev' : 'friendships'));
        const friendIds: string[] = [];
        
        friendshipsSnapshot.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.status === 'accepted') {
            if (data.senderId === currentUser.id) {
              friendIds.push(data.receiverId);
            } else if (data.receiverId === currentUser.id) {
              friendIds.push(data.senderId);
            }
          }
        });

        const usersSnapshot = await getDocs(collection(db, environment === 'development' ? 'users_dev' : 'users'));
        const friendList: User[] = [];
        usersSnapshot.forEach((docSnap) => {
          const userData = docSnap.data() as any;
          if (docSnap.id === currentUser.id || friendIds.includes(docSnap.id)) {
            friendList.push({ id: docSnap.id, ...userData });
          }
        });
        setFriends(friendList);

        const seasonsRef = collection(db, environment === 'development' ? 'seasons_dev' : 'seasons');
        const q = query(seasonsRef, where('status', '==', 'active'));
        const seasonSnapshot = await getDocs(q);

        let foundSeason: Season | null = null;
        seasonSnapshot.forEach((docSnap) => {
          if (!foundSeason) {
            foundSeason = { id: docSnap.id, ...(docSnap.data() as any) };
          }
        });
        setActiveSeason(foundSeason);

        const sportsSnapshot = await getDocs(collection(db, environment === 'development' ? 'sports_dev' : 'sports'));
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
        notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to load initial form data.' });
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchInitialData();
    }
  }, [currentUser, authLoading, environment]);

  // Determine if editing is blocked
  const cannotEdit = !userPermissions.canEdit && !userPermissions.isAdmin;

  const handleGetLocation = () => {
    if (cannotEdit) return;
    if (!navigator.geolocation) {
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Geolocation is not supported by your browser.' });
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
        notifications.show({ autoClose: 4000, color: 'green', mt: 70, title: 'Success', message: 'Location acquired successfully!' });
      },
      (error) => {
        console.error('Geolocation error:', error);
        setGettingLocation(false);
        notifications.show({ autoClose: 4000, color: 'red', mt: 70, title: 'Error', message: 'Unable to retrieve your location.' });
      },
      { enableHighAccuracy: true }
    );
  };

  const handleMapSelect = (lat: number, lng: number) => {
    if (cannotEdit) return;
    form.setFieldValue('location', { lat, lng });
    form.setFieldValue('locationText', `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    setMapModalOpened(false);
    notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Location pinned from map!' });
  };

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser || !activeSeason) return;

    if (cannotEdit) {
      notifications.show({ color: 'red', mt: 70, title: 'Access Denied', message: 'You do not have the required permissions to add games.' });
      return;
    }

    setSubmitting(true);
    try {
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(db, environment === 'development' ? 'sports_dev' : 'sports', sportDocId);
      const sportSnap = await getDoc(sportDocRef);

      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, {
          name: formattedSport,
          createdAt: serverTimestamp(),
        });
      }

      const gameRef = doc(collection(db, environment === 'development' ? 'games_dev' : 'games'));
      const newGame: GameDoc = {
        id: gameRef.id,
        sport: formattedSport,
        date: Timestamp.fromDate(new Date(values.date)),
        location: values.location,
        participants: values.participantIds,
        winnerId: values.winnerId,
        seasonId: activeSeason.id,
        createdBy: currentUser.id,
        createdAt: serverTimestamp() as Timestamp,
      };

      await setDoc(gameRef, newGame);
      await evaluateCustomBets(newGame);

      notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Game logged and custom bets evaluated!' });
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to create game', err);
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to save game.' });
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
    label: (f.displayName || 'Unknown') + (f.id === currentUser?.id ? ' (You)' : ''),
  }));

  const participantWinnerOptions = friends
    .filter((f) => form.values.participantIds.includes(f.id))
    .map((f) => ({
      value: f.id,
      label: (f.displayName || 'Unknown') + (f.id === currentUser?.id ? ' (You)' : ''),
    }));

  return (
    <Container size={520} my={30} pb={80} pt={70}>
      <Paper radius="lg" p="xl" withBorder bg="var(--mantine-color-dark-8)" style={{ borderColor: 'var(--mantine-color-dark-5)' }}>
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Group gap="sm" mb={4}>
              <ThemeIcon color="blue" variant="light" size={44} radius="md">
                <IconPlus size={24} />
              </ThemeIcon>
              <div>
                <Title order={3} c="white" fw={800}>Log New Match</Title>
                <Text size="sm" c="dimmed">Record game results to update season rankings</Text>
              </div>
            </Group>

            {cannotEdit && (
              <Box
                p="sm"
                style={{
                  borderRadius: 'var(--mantine-radius-md)',
                  backgroundColor: 'rgba(250, 82, 82, 0.08)',
                  border: '1px solid var(--mantine-color-red-8)',
                }}
              >
                <Group gap="xs" wrap="nowrap">
                  <ThemeIcon color="red" variant="light" size={26} radius="xl">
                    <IconLock size={15} />
                  </ThemeIcon>
                  <Text size="sm" c="red.4" fw={600}>
                    You do not have the required permissions to add new games.
                  </Text>
                </Group>
              </Box>
            )}

            <Alert variant="light" color={activeSeason ? 'blue' : 'red'} icon={<IconInfoCircle size={18} />}>
              {activeSeason ? (
                <Text size="sm" fw={500}>Recording under active season: <b style={{ color: 'white' }}>{activeSeason.name}</b></Text>
              ) : (
                <Text size="sm" c="red.4" fw={600}>No active season found.</Text>
              )}
            </Alert>

            <Autocomplete
              label="Sport"
              placeholder="Select or type a sport"
              required
              size="md"
              data={sportOptions}
              disabled={cannotEdit}
              leftSection={<IconBallFootball size={18} color="var(--mantine-color-blue-4)" />}
              {...form.getInputProps('sport')}
              comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
            />

            <DateInput
              label="Game Date"
              placeholder="Pick date"
              required
              size="md"
              maxDate={new Date()}
              disabled={cannotEdit}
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
              disabled={cannotEdit}
              {...form.getInputProps('participantIds')}
              comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
            />

            <Select
              label="Winner"
              placeholder="Select match winner"
              required
              size="md"
              data={participantWinnerOptions}
              disabled={cannotEdit || form.values.participantIds.length === 0}
              leftSection={<IconTrophy size={18} style={{ color: '#ffd43b' }} />}
              {...form.getInputProps('winnerId')}
              comboboxProps={{ transitionProps: { transition: 'fade-down', duration: 200 } }}
            />

            {/* GPS Location Box & Map Picker Trigger */}
            <Box p="sm" px="md" mt={4} style={{ borderRadius: 'var(--mantine-radius-md)', backgroundColor: 'var(--mantine-color-dark-9)', border: '1px solid var(--mantine-color-dark-6)' }}>
              <Group justify="space-between" align="center">
                <Stack gap={2}>
                  <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.4px' }}>Match Coordinates</Text>
                  <Text size="sm" fw={600} c="gray.3">{form.values.locationText}</Text>
                </Stack>
                <Group gap="xs">
                  <Button 
                    variant="light" 
                    color="blue"
                    size="sm" 
                    leftSection={<IconMapPin size={15} />}
                    loading={gettingLocation}
                    onClick={handleGetLocation}
                    disabled={cannotEdit}
                  >
                    GPS
                  </Button>
                  <Button 
                    variant="light" 
                    color="cyan"
                    size="sm" 
                    leftSection={<IconWorld size={15} />}
                    onClick={() => setMapModalOpened(true)}
                    disabled={cannotEdit}
                  >
                    Map
                  </Button>
                </Group>
              </Group>
            </Box>

            <Button 
              type="submit" 
              fullWidth 
              mt="md" 
              size="lg" 
              radius="md"
              loading={submitting}
              disabled={!activeSeason || cannotEdit}
              leftSection={<IconBallFootball size={20} />}
            >
              Save Game
            </Button>
          </Stack>
        </form>
      </Paper>

      {/* Map Selection Modal */}
      <Modal 
        opened={mapModalOpened} 
        onClose={() => setMapModalOpened(false)} 
        title={<Text fw={700} c="white" size="lg">Click on map to select game location</Text>}
        size="lg"
        centered
        styles={{
          content: { backgroundColor: 'var(--mantine-color-dark-8)', border: '1px solid var(--mantine-color-dark-5)' },
          header: { backgroundColor: 'var(--mantine-color-dark-8)' },
          body: { height: '400px' }
        }}
      >
        <Box h="100%" style={{ width: '100%' }}>
          <MapPicker 
            initialLat={form.values.location.lat !== 0 ? form.values.location.lat : 60.3922} 
            initialLng={form.values.location.lng !== 0 ? form.values.location.lng : 25.0330} 
            onSelectLocation={handleMapSelect} 
          />
        </Box>
      </Modal>
    </Container>
  );
}