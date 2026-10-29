'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { 
  Container, Paper, Text, Button, Group, 
  Autocomplete, MultiSelect, Stack, Loader, Center, Select, Modal, ThemeIcon, Box, Title 
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, Timestamp, collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { 
  IconBallFootball, IconMapPin, IconArrowLeft, 
  IconTrash, IconTrophy, IconEdit, IconLock
} from '@tabler/icons-react';
import { FriendshipDoc, User, GameDoc, GameLocation } from '@/app/types';

// Dynamically import your MapPicker component to prevent SSR window reference issues in Next.js
const MapPicker = dynamic(() => import('@/app/components/MapPicker'), { 
  ssr: false,
  loading: () => <Center h={350}><Loader size="md" /></Center>
});

export default function EditGamePage() {
  const params = useParams();
  const router = useRouter();
  const gameId = params.gameId as string;
  const { user: currentUser, loading: authLoading } = useAuth();

  const [friends, setFriends] = useState<User[]>([]);
  const [sportOptions, setSportOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [mapModalOpened, setMapModalOpened] = useState(false);
  
  const [deleteModalOpened, setDeleteModalOpened] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [, setGameData] = useState<GameDoc | null>(null);
  const [isSeasonClosed, setIsSeasonClosed] = useState(false);
  const [userPermissions, setUserPermissions] = useState({ canEdit: false, canDelete: false, isAdmin: false });

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  const form = useForm({
    initialValues: {
      sport: '',
      date: new Date(),
      participantIds: [] as string[],
      winnerId: '',
      location: { lat: 60.3922, lng: 25.0330 } as GameLocation,
      locationText: 'Not set',
    },
    validate: {
      sport: (value) => (!value ? 'Sport is required' : null),
      date: (value) => (!value ? 'Date is required' : null),
      participantIds: (value) => (value.length < 2 ? 'Select at least 2 participants for the game' : null),
      winnerId: (value, values) => (!value ? 'Winner is required' : !values.participantIds.includes(value) ? 'Winner must be one of the participants' : null),
    },
  });

  // Safe date converter helper
  function toJsDate(value: any): Date {
    if (!value) return new Date();
    if (value instanceof Date) return value;
    if (typeof value.toDate === 'function') return value.toDate();
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  useEffect(() => {
    async function fetchGameAndInitialData() {
      if (!currentUser || !gameId) return;
      try {
        // Fetch current user document to evaluate permissions
        const userDocRef = doc(db, environment === 'development' ? 'users_dev' : 'users', currentUser.id);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          const uData = userSnap.data();
          setUserPermissions({
            canEdit: uData.permissions?.canEdit ?? false,
            canDelete: uData.permissions?.canDelete ?? false,
            isAdmin: uData.isAdmin ?? false,
          });
        }

        const gameSnap = await getDoc(doc(db, environment === 'development' ? 'games_dev' : 'games', gameId));
        if (!gameSnap.exists()) {
          notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Game not found.' });
          router.push('/games/new');
          return;
        }

        const gData = gameSnap.data() as GameDoc;
        setGameData(gData);

        // Check whether the season this game belongs to is closed
        if ((gData as any).seasonId) {
          try {
            const seasonSnap = await getDoc(doc(db, environment === 'development' ? 'seasons_dev' : 'seasons', (gData as any).seasonId));
            if (seasonSnap.exists()) {
              const seasonData = seasonSnap.data() as any;
              setIsSeasonClosed(seasonData.status === 'closed');
            }
          } catch (seasonErr) {
            console.error('Failed to check season status', seasonErr);
          }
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

        const sportsSnapshot = await getDocs(collection(db, environment === 'development' ? 'sports_dev' : 'sports'));
        const sportsList: string[] = [];
        sportsSnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name) sportsList.push(data.name);
        });
        setSportOptions(sportsList);

        const gameDate = gData.date?.toDate ? gData.date.toDate() : new Date();
        const lat = gData.location?.lat || 60.4518;
        const lng = gData.location?.lng || 22.2666;

        form.setValues({
          sport: gData.sport || '',
          date: gameDate,
          participantIds: gData.participants || [],
          winnerId: gData.winnerId || '',
          location: { lat, lng },
          locationText: gData.location ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'Not set',
        });

      } catch (err) {
        console.error('Failed to load game details', err);
        notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to load game data.' });
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchGameAndInitialData();
    }
  }, [currentUser, authLoading, gameId]);

  // Determine effective disabled status based on season closure or permissions
  const cannotEdit = isSeasonClosed || (!userPermissions.canEdit && !userPermissions.isAdmin);
  const cannotDelete = isSeasonClosed || (!userPermissions.canDelete && !userPermissions.isAdmin);

  const handleGetLocation = () => {
    if (cannotEdit) return;
    if (!navigator.geolocation) {
      notifications.show({ autoClose: 4000, color: 'red', mt: 70, title: 'Error', message: 'Geolocation is not supported.' });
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
        notifications.show({ autoClose: 4000, color: 'green', mt: 70, title: 'Success', message: 'Location acquired via GPS!' });
      },
      () => {
        setGettingLocation(false);
        notifications.show({ autoClose: 4000, color: 'red', mt: 70, title: 'Error', message: 'Unable to retrieve location.' });
      },
      { enableHighAccuracy: true }
    );
  };

  const handleMapSelect = (lat: number, lng: number) => {
    if (cannotEdit) return;
    form.setFieldValue('location', { lat, lng });
    form.setFieldValue('locationText', `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    setMapModalOpened(false);
    notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Location selected from map!' });
  };

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser || !gameId) return;

    if (cannotEdit) {
      notifications.show({ color: 'red', mt: 70, title: 'Access Denied', message: 'You do not have permission to edit games or the season is closed.' });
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

    const gameRef = doc(db, environment === 'development' ? 'games_dev' : 'games', gameId);
      await setDoc(gameRef, {
        sport: formattedSport,
        date: Timestamp.fromDate(toJsDate(values.date)), // <--- wrapped with toJsDate
        location: values.location,
        participants: values.participantIds,
        winnerId: values.winnerId,
      }, { merge: true });

      notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Game updated successfully!' });
      router.back();
    } catch (err) {
      console.error('Failed to update game', err);
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to update game.' });
    } finally {
      setSubmitting(false);
    }
  });

  const handleDeleteGame = async () => {
    if (cannotDelete) {
      notifications.show({ color: 'red', mt: 70, title: 'Access Denied', message: 'You do not have permission to delete games or the season is closed.' });
      setDeleteModalOpened(false);
      return;
    }

    setDeleting(true);
    try {
      await deleteDoc(doc(db, environment === 'development' ? 'games_dev' : 'games', gameId));
      notifications.show({ color: 'blue', mt: 70, title: 'Deleted', message: 'Game removed successfully.' });
      router.back();
    } catch (err) {
      console.error('Failed to delete game', err);
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to delete game.' });
    } finally {
      setDeleting(false);
      setDeleteModalOpened(false);
    }
  };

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
      <Group justify="space-between" mb="lg">
        <Button 
          variant="subtle" 
          color="gray"
          size="sm"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => router.back()}
        >
          Back
        </Button>
        <Button 
          variant="light" 
          color="red" 
          size="sm"
          leftSection={<IconTrash size={16} />}
          onClick={() => setDeleteModalOpened(true)}
          disabled={cannotDelete}
        >
          Delete Game
        </Button>
      </Group>

      <Paper 
        radius="lg" 
        p="xl" 
        withBorder 
        bg="var(--mantine-color-dark-8)" 
        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
      >
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Group justify="space-between" align="center" mb={4}>
              <Group gap="sm">
                <ThemeIcon color="blue" variant="light" size={44} radius="md">
                  <IconEdit size={24} />
                </ThemeIcon>
                <div>
                  <Title order={3} c="white" fw={800}>Edit Match</Title>
                  <Text size="sm" c="dimmed">Update details, players, or location</Text>
                </div>
              </Group>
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
                    {isSeasonClosed 
                      ? 'This game belongs to a closed season and can no longer be edited or deleted.' 
                      : 'You do not have the required permissions to edit games.'}
                  </Text>
                </Group>
              </Box>
            )}

            <Autocomplete
              label="Sport"
              placeholder="Select or type a sport"
              required
              size="md"
              data={sportOptions}
              leftSection={<IconBallFootball size={18} color="var(--mantine-color-blue-4)" />}
              disabled={cannotEdit}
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

            <Box 
              p="sm" 
              px="md"
              mt={4}
              style={{ 
                borderRadius: 'var(--mantine-radius-md)',
                backgroundColor: 'var(--mantine-color-dark-9)',
                border: '1px solid var(--mantine-color-dark-6)'
              }}
            >
              <Group justify="space-between" align="center">
                <Stack gap={2}>
                  <Text size="xs" tt="uppercase" fw={700} c="dimmed" style={{ letterSpacing: '0.4px' }}>
                    Match Coordinates
                  </Text>
                  <Text size="sm" fw={600} c="gray.3">
                    {form.values.locationText}
                  </Text>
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
                    leftSection={<IconMapPin size={15} />}
                    onClick={() => setMapModalOpened(true)}
                    disabled={cannotEdit}
                  >
                    Pick on Map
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
              disabled={cannotEdit}
              leftSection={<IconBallFootball size={20} />}
              style={{ fontWeight: 600 }}
            >
              Save Changes
            </Button>
          </Stack>
        </form>
      </Paper>

      {/* Map Picker Modal wrapping your existing MapPicker component */}
      <Modal
        opened={mapModalOpened}
        onClose={() => setMapModalOpened(false)}
        title={<Text fw={700} c="white" size="lg">Pick Location on Map</Text>}
        size="lg"
        centered
        styles={{
          content: { backgroundColor: 'var(--mantine-color-dark-8)', border: '1px solid var(--mantine-color-dark-5)' },
          header: { backgroundColor: 'var(--mantine-color-dark-8)' },
          body: { height: '400px' }
        }}
      >
        <MapPicker 
          initialLat={form.values.location.lat !== 0 ? form.values.location.lat : 60.4518} 
          initialLng={form.values.location.lng !== 0 ? form.values.location.lng : 22.2666} 
          onSelectLocation={handleMapSelect} 
        />
      </Modal>

      <Modal
        opened={deleteModalOpened}
        onClose={() => setDeleteModalOpened(false)}
        title={<Text fw={700} c="white" size="lg">Confirm Game Deletion</Text>}
        centered
        styles={{
          content: { backgroundColor: 'var(--mantine-color-dark-8)', border: '1px solid var(--mantine-color-dark-5)' },
          header: { backgroundColor: 'var(--mantine-color-dark-8)' },
        }}
      >
        <Text size="md" c="dimmed" mb="xl">
          Are you sure you want to delete this game? This action cannot be undone and will remove it from all stats.
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" size="sm" onClick={() => setDeleteModalOpened(false)}>
            Cancel
          </Button>
          <Button color="red" size="sm" loading={deleting} onClick={handleDeleteGame}>
            Delete Game
          </Button>
        </Group>
      </Modal>
    </Container>
  );
}