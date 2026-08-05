// app/profile/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Container, Paper, Title, Text, Button, Stack, Group, 
  Avatar, Indicator, Modal, Table, rem 
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { IconUsers, IconBell, IconLogout, IconMedal, IconTrophy } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { Friendship, FriendshipDoc, User, Season } from '@/app/types';

export default function ProfilePage() {
  const router = useRouter();
  const { user } = useAuth();

  const [pendingRequests, setPendingRequests] = useState<(Friendship & { senderUser?: User })[]>([]);
  const [modalOpened, setModalOpened] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [podiumCounts, setPodiumCounts] = useState({ first: 0, second: 0, third: 0 });

  // Fetch pending friend requests and season standings for podium counts
  useEffect(() => {
    async function fetchData() {
      if (!user) return;
      try {
        // Fetch friendships & users
        const friendshipsSnapshot = await getDocs(collection(db, 'friendships'));
        const usersSnapshot = await getDocs(collection(db, 'users'));

        const usersMap = new Map<string, User>();
        usersSnapshot.forEach((docSnap) => {
          usersMap.set(docSnap.id, { id: docSnap.id, ...(docSnap.data() as any) });
        });

        const requests: (Friendship & { senderUser?: User })[] = [];
        friendshipsSnapshot.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.receiverId === user.uid && data.status === 'pending') {
            requests.push({
              id: docSnap.id,
              ...data,
              senderUser: usersMap.get(data.senderId),
            });
          }
        });
        setPendingRequests(requests);

        // Fetch seasons to calculate 1st, 2nd, and 3rd place finishes
        const seasonsSnapshot = await getDocs(collection(db, 'seasons'));
        let firstCount = 0;
        let secondCount = 0;
        let thirdCount = 0;

        seasonsSnapshot.forEach((docSnap) => {
          const seasonData = docSnap.data() as any;
          if (seasonData.status === 'closed') {
            if (seasonData.winnerId === user.uid) {
              firstCount++;
            }
            if (seasonData.secondPlaceId === user.uid) {
              secondCount++;
            }
            if (seasonData.thirdPlaceId === user.uid) {
              thirdCount++;
            }
          }
        });

        setPodiumCounts({ first: firstCount, second: secondCount, third: thirdCount });
      } catch (err) {
        console.error('Failed to load profile data', err);
      }
    }

    fetchData();
  }, [user]);

  const handleAcceptRequest = async (friendshipId: string) => {
    setActionLoadingId(friendshipId);
    try {
      const friendshipRef = doc(db, 'friendships', friendshipId);
      await setDoc(friendshipRef, { status: 'accepted' }, { merge: true });

      setPendingRequests((prev) => prev.filter((req) => req.id !== friendshipId));
      notifications.show({ color: 'green', title: 'Success', message: 'Friend request accepted!' });
    } catch (err) {
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to accept request' });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRequest = async (friendshipId: string) => {
    setActionLoadingId(friendshipId);
    try {
      await deleteDoc(doc(db, 'friendships', friendshipId));
      setPendingRequests((prev) => prev.filter((req) => req.id !== friendshipId));
      notifications.show({ color: 'blue', title: 'Declined', message: 'Friend request declined' });
    } catch (err) {
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to decline request' });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(auth);
      notifications.show({ color: 'blue', title: 'Logged Out', message: 'Successfully logged out.' });
      router.push('/login');
    } catch (err) {
      console.error('Failed to sign out', err);
      notifications.show({ color: 'red', title: 'Error', message: 'Failed to log out.' });
      setLoggingOut(false);
    }
  };

  return (
    <Container size={480} my={50}>
      <Group justify="flex-end" mb="md">
        <Indicator inline processing disabled={pendingRequests.length === 0} color="red" size={12}>
          <Button
            variant="default"
            size="compact-sm"
            leftSection={<IconBell size={16} />}
            onClick={() => setModalOpened(true)}
          >
            Notifications ({pendingRequests.length})
          </Button>
        </Indicator>
      </Group>

      <Paper radius="lg" p="xl" withBorder shadow="md">
        <Stack align="center" mb={20}>
          <Avatar 
            src={user?.photoURL} 
            size={80} 
            radius={80} 
            color="blue"
            mb="xs"
          >
            {user?.displayName?.charAt(0) || user?.email?.charAt(0) || 'U'}
          </Avatar>
          <Title order={2} ta="center" fw={900} style={{ letterSpacing: rem(-0.5) }}>
            {user?.displayName || 'My Profile'}
          </Title>
          <Text c="dimmed" fz="sm" ta="center" mt={-6}>
            {user?.email}
          </Text>
        </Stack>

        {/* Season Medals / Podium Finishes Overview */}
        <Group justify="center" gap="xl" mb={30} p="xs" bg="var(--mantine-color-default-hover)" style={{ borderRadius: rem(8) }}>
          <Group gap={6}>
            <IconTrophy size={20} color="var(--mantine-color-yellow-6)" />
            <Text size="sm" fw={700}>{podiumCounts.first}</Text>
            <Text size="xs" c="dimmed">1st</Text>
          </Group>
          <Group gap={6}>
            <IconMedal size={20} color="var(--mantine-color-gray-5)" />
            <Text size="sm" fw={700}>{podiumCounts.second}</Text>
            <Text size="xs" c="dimmed">2nd</Text>
          </Group>
          <Group gap={6}>
            <IconMedal size={20} color="var(--mantine-color-orange-7)" />
            <Text size="sm" fw={700}>{podiumCounts.third}</Text>
            <Text size="xs" c="dimmed">3rd</Text>
          </Group>
        </Group>

        <Stack gap="md">
          <Button
            variant="light"
            color="blue"
            size="lg"
            h={60}
            leftSection={<IconUsers style={{ width: rem(22), height: rem(22) }} />}
            onClick={() => router.push('/profile/friends')}
            justify="center"
          >
            Manage Friends
          </Button>

          <Button
            variant="light"
            color="red"
            size="lg"
            h={60}
            loading={loggingOut}
            leftSection={<IconLogout style={{ width: rem(22), height: rem(22) }} />}
            onClick={handleLogout}
            justify="center"
          >
            Log Out
          </Button>
        </Stack>
      </Paper>

      {/* Popup Modal for Friend Requests */}
      <Modal 
        opened={modalOpened} 
        onClose={() => setModalOpened(false)} 
        title={<Text fw={700}>Pending Friend Requests</Text>}
        centered
      >
        {pendingRequests.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            No pending friend requests
          </Text>
        ) : (
          <Table verticalSpacing="md" striped>
            <Table.Tbody>
              {pendingRequests.map((req) => {
                const isLoading = actionLoadingId === req.id;
                const senderName = req.senderUser?.displayName || 'Unknown User';

                return (
                  <Table.Tr key={req.id}>
                    <Table.Td>
                      <Group gap="sm">
                        <Avatar radius="xl" color="blue">
                          {senderName.charAt(0)}
                        </Avatar>
                        <Text fw={500}>{senderName}</Text>
                      </Group>
                    </Table.Td>
                    <Table.Td ta="right">
                      <Group justify="flex-end" gap="xs">
                        <Button
                          size="xs"
                          color="green"
                          loading={isLoading}
                          onClick={() => handleAcceptRequest(req.id)}
                        >
                          Accept
                        </Button>
                        <Button
                          size="xs"
                          variant="subtle"
                          color="red"
                          loading={isLoading}
                          onClick={() => handleDeclineRequest(req.id)}
                        >
                          Decline
                        </Button>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        )}
      </Modal>
    </Container>
  );
}