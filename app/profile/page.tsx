// app/profile/page.tsx
'use client';
import { useEffect, useState } from 'react';
import { 
  Container, Paper, Title, Text, Button, Stack, Group, 
  Avatar, Indicator, Modal, Table, ThemeIcon, Box, Badge, Loader, Center 
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { 
  IconUsers, IconBell, IconLogout, IconMedal, 
  IconTrophy, IconUserCheck, IconUserX, IconUser 
} from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { Friendship, FriendshipDoc, User } from '@/app/types';

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [pendingRequests, setPendingRequests] = useState<(Friendship & { senderUser?: User })[]>([]);
  const [modalOpened, setModalOpened] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [podiumCounts, setPodiumCounts] = useState({ first: 0, second: 0, third: 0 });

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
      } finally {
        setLoadingData(false);
      }
    }

    if (!authLoading && user) {
      fetchData();
    }
  }, [user, authLoading]);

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

  if (authLoading || loadingData) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <Container size={500} my={30} pb={80}>
      {/* Top Header Bar */}
      <Group justify="space-between" align="center" mb="lg">
        <Group gap="sm">
          <ThemeIcon color="blue" variant="light" size={40} radius="md">
            <IconUser size={22} />
          </ThemeIcon>
          <div>
            <Title order={3} c="white" fw={800}>Profile</Title>
            <Text size="xs" c="dimmed">Account settings & achievements</Text>
          </div>
        </Group>

        <Indicator inline processing disabled={pendingRequests.length === 0} color="red" size={10} offset={2}>
          <Button
            variant="light"
            color="gray"
            size="xs"
            leftSection={<IconBell size={16} />}
            onClick={() => setModalOpened(true)}
          >
            Notifications ({pendingRequests.length})
          </Button>
        </Indicator>
      </Group>

      {/* Profile Card */}
      <Paper 
        radius="lg" 
        p="xl" 
        withBorder 
        bg="var(--mantine-color-dark-8)" 
        style={{ borderColor: 'var(--mantine-color-dark-5)' }}
      >
        <Stack align="center" mb="lg">
          <Avatar 
            src={user?.photoURL} 
            size={88} 
            radius="xl" 
            color="blue"
            style={{ 
              border: '2px solid var(--mantine-color-blue-6)',
              boxShadow: '0 0 16px rgba(34, 139, 230, 0.25)' 
            }}
          >
            {user?.displayName?.charAt(0) || user?.email?.charAt(0) || 'U'}
          </Avatar>
          <div style={{ textAlign: 'center' }}>
            <Title order={3} c="white" fw={800}>
              {user?.displayName || 'My Profile'}
            </Title>
            <Text c="dimmed" size="xs" mt={2}>
              {user?.email}
            </Text>
          </div>
        </Stack>

        {/* Career Trophies / Podium Finishes Banner */}
        <Box 
          p="md" 
          mb="xl" 
          style={{ 
            borderRadius: 'var(--mantine-radius-md)',
            backgroundColor: 'var(--mantine-color-dark-9)',
            border: '1px solid var(--mantine-color-dark-6)'
          }}
        >
          <Text size="10px" fw={700} c="dimmed" tt="uppercase" ta="center" mb="sm" style={{ letterSpacing: '0.5px' }}>
            Season Career Trophies
          </Text>

          <Group justify="space-around" align="center">
            {/* 1st Place */}
            <Stack gap={2} align="center">
              <Group gap={4}>
                <IconTrophy size={18} style={{ color: '#ffd43b', filter: 'drop-shadow(0 0 4px rgba(250, 176, 5, 0.6))' }} />
                <Text size="md" fw={800} c="white">{podiumCounts.first}</Text>
              </Group>
              <Badge size="xs" variant="light" color="yellow" radius="sm">
                1st Place
              </Badge>
            </Stack>

            {/* 2nd Place */}
            <Stack gap={2} align="center">
              <Group gap={4}>
                <IconMedal size={18} style={{ color: '#ced4da' }} />
                <Text size="md" fw={800} c="white">{podiumCounts.second}</Text>
              </Group>
              <Badge size="xs" variant="light" color="gray" radius="sm">
                2nd Place
              </Badge>
            </Stack>

            {/* 3rd Place */}
            <Stack gap={2} align="center">
              <Group gap={4}>
                <IconMedal size={18} style={{ color: '#f59f00' }} />
                <Text size="md" fw={800} c="white">{podiumCounts.third}</Text>
              </Group>
              <Badge size="xs" variant="light" color="orange" radius="sm">
                3rd Place
              </Badge>
            </Stack>
          </Group>
        </Box>

        {/* Actions */}
        <Stack gap="sm">
          <Button
            variant="light"
            color="blue"
            size="md"
            radius="md"
            leftSection={<IconUsers size={18} />}
            onClick={() => router.push('/profile/friends')}
            style={{ fontWeight: 600 }}
          >
            Manage Friends
          </Button>

          <Button
            variant="light"
            color="red"
            size="md"
            radius="md"
            loading={loggingOut}
            leftSection={<IconLogout size={18} />}
            onClick={handleLogout}
            style={{ fontWeight: 600 }}
          >
            Log Out
          </Button>
        </Stack>
      </Paper>

      {/* Notifications Modal for Pending Friend Requests */}
      <Modal 
        opened={modalOpened} 
        onClose={() => setModalOpened(false)} 
        title={<Text fw={700} c="white">Pending Friend Requests</Text>}
        centered
        styles={{
          content: { backgroundColor: 'var(--mantine-color-dark-8)', border: '1px solid var(--mantine-color-dark-5)' },
          header: { backgroundColor: 'var(--mantine-color-dark-8)' },
        }}
      >
        {pendingRequests.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl" size="sm">
            No pending friend requests
          </Text>
        ) : (
          <Table verticalSpacing="xs" horizontalSpacing="xs">
            <Table.Tbody>
              {pendingRequests.map((req) => {
                const isLoading = actionLoadingId === req.id;
                const senderName = req.senderUser?.displayName || 'Unknown User';

                return (
                  <Table.Tr key={req.id}>
                    <Table.Td style={{ borderBottom: '1px solid var(--mantine-color-dark-6)' }}>
                      <Group gap="xs" wrap="nowrap">
                        <Avatar radius="xl" size="sm" color="blue">
                          {senderName.charAt(0)}
                        </Avatar>
                        <Text fw={600} size="xs" c="white" truncate maw={140}>
                          {senderName}
                        </Text>
                      </Group>
                    </Table.Td>
                    <Table.Td ta="right" style={{ borderBottom: '1px solid var(--mantine-color-dark-6)' }}>
                      <Group justify="flex-end" gap={6} wrap="nowrap">
                        <Button
                          size="xs"
                          color="green"
                          leftSection={<IconUserCheck size={12} />}
                          loading={isLoading}
                          onClick={() => handleAcceptRequest(req.id)}
                        >
                          Accept
                        </Button>
                        <Button
                          size="xs"
                          variant="subtle"
                          color="red"
                          leftSection={<IconUserX size={12} />}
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