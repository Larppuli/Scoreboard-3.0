// app/games/[gameId]/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  Container, Paper, Text, Button, Group, 
  Autocomplete, MultiSelect, Stack, Loader, Center, Alert, Select, Badge, Modal 
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, Timestamp, collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { IconBallFootball, IconMapPin, IconInfoCircle, IconArrowLeft, IconTrash } from '@tabler/icons-react';
import { FriendshipDoc, User, GameDoc, GameLocation } from '@/app/types';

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
  
  const [deleteModalOpened, setDeleteModalOpened] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [gameData, setGameData] = useState<GameDoc | null>(null);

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
    async function fetchGameAndInitialData() {
      if (!currentUser || !gameId) return;
      try {
        // 1. Fetch the specific game document
        const gameSnap = await getDoc(doc(db, 'games', gameId));
        if (!gameSnap.exists()) {
          notifications.show({ color: 'red', title: 'Error', message: 'Game not found.' });
          router.push('/games/new');
          return;
        }

        const gData = gameSnap.data() as GameDoc;
        setGameData(gData);

        // 2. Fetch friendships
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

        // 3. Fetch users
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const friendList: User[] = [];
        usersSnapshot.forEach((docSnap) => {
          const userData = docSnap.data() as any;
          if (docSnap.id === currentUser.uid || friendIds.includes(docSnap.id)) {
            friendList.push({ id: docSnap.id, ...userData });
          }
        });
        setFriends(friendList);

        // 4. Fetch sports
        const sportsSnapshot = await getDocs(collection(db, 'sports'));
        const sportsList: string[] = [];
        sportsSnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name) sportsList.push(data.name);
        });
        setSportOptions(sportsList);

        // 5. Populate form values
        const gameDate = gData.date?.toDate ? gData.date.toDate() : new Date();
        const lat = gData.location?.lat || 0;
        const lng = gData.location?.lng || 0;

        form.setValues({
          sport: gData.sport || '',
          date: gameDate,
          participantIds: gData.participants || [],
          winnerId: gData.winnerId || '',
          location: { lat, lng },
          locationText: lat !== 0 || lng !== 0 ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'Not set',
        });

      } catch (err) {
        console.error('Failed to load game details', err);
        notifications.show({ color: 'red', title: 'Error', message: 'Failed to load game data.' });
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchGameAndInitialData();
    }
  }, [currentUser, authLoading, gameId]);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      notifications.show({ color: 'red', title: 'Error', message: 'Geolocation is not supported.' });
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
        notifications.show({ color: 'green', title: 'Success', message: 'Location acquired!' });
      },
      () => {
        setGettingLocation(false);
        notifications.show({ color: 'red', title: 'Error', message: 'Unable to retrieve location.' });
      },
      { enableHighAccuracy: true }
    );
  };

  const handleSubmit = form.onSubmit(async (values) => {
    if (!currentUser || !gameId) return;
    setSubmitting(true);

    try {
      const rawSport = values.sport.trim();
      const formattedSport = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

      // Check/Add sport to collection if new
      const sportDocId = formattedSport.toLowerCase().replace(/\s+/g, '-');
      const sportDocRef = doc(db, 'sports', sportDocId);
      const sportSnap = await getDoc(sportDocRef);

      if (!sportSnap.exists()) {
        await setDoc(sportDocRef, {
          name: formattedSport,
          createdAt: serverTimestamp(),
        });
      }

      const gameRef = doc(db, 'games', gameId);
      await setDoc(gameRef, {
        sport: formattedSport,
        date: Timestamp.fromDate(values.date),
        location: values.location,
        participants: values.participantIds,
        winnerId: values.winnerId,
      }, { merge: true });

      notifications.show({ color: 'green', title: 'Success', message: 'Game updated successfully!' });
      router.back();
    } catch (err) {
      console.error('Failed to update game', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to update game.' });
    } finally {
      setSubmitting(false);
    }
  });

  const handleDeleteGame = async () => {
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'games', gameId));
      notifications.show({ color: 'blue', title: 'Deleted', message: 'Game removed successfully.' });
      router.back();
    } catch (err) {
      console.error('Failed to delete game', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to delete game.' });
    } finally {
      setDeleting(false);
      setDeleteModalOpened(false);
    }
  };

  if (authLoading || loading) {
    return (
      <Center h="100vh">
        <Loader size="lg" />
      </Center>
    );
  }

  const friendOptions = friends.map((f) => ({
    value: f.id,
    label: (f.displayName || f.displayName || 'Unknown') + (f.id === currentUser?.uid ? ' (You)' : ''),
  }));

  const participantWinnerOptions = friends
    .filter((f) => form.values.participantIds.includes(f.id))
    .map((f) => ({
      value: f.id,
      label: (f.displayName || f.displayName || 'Unknown') + (f.id === currentUser?.uid ? ' (You)' : ''),
    }));

  return (
    <Container size={480} my={40}>
      <Group justify="space-between" mb="md">
        <Button 
          variant="default" 
          size="xs"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => router.back()}
        >
          Back
        </Button>
        <Button 
          variant="light" 
          color="red" 
          size="xs"
          leftSection={<IconTrash size={16} />}
          onClick={() => setDeleteModalOpened(true)}
        >
          Delete Game
        </Button>
      </Group>

      <Paper radius="md" p="xl" withBorder shadow="md">
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <Group justify="space-between" align="center">
              <Text fw={700} size="lg">Edit Game</Text>
              <Badge color="blue" variant="light">ID: {gameId.slice(0, 6)}...</Badge>
            </Group>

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
              leftSection={<IconBallFootball size={18} />}
            >
              Update Game
            </Button>
          </Stack>
        </form>
      </Paper>

      {/* Delete Confirmation Modal */}
      <Modal
        opened={deleteModalOpened}
        onClose={() => setDeleteModalOpened(false)}
        title={<Text fw={700}>Confirm Game Deletion</Text>}
        centered
      >
        <Text size="sm" mb="xl">
          Are you sure you want to delete this game? This action cannot be undone.
        </Text>
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => setDeleteModalOpened(false)}>
            Cancel
          </Button>
          <Button color="red" loading={deleting} onClick={handleDeleteGame}>
            Delete
          </Button>
        </Group>
      </Modal>
    </Container>
  );
}