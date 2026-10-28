// app/friends/page.tsx
'use client';
import { useEffect, useState, useMemo } from 'react';
import { 
  Container, Title, Text, Button, Group, Stack,
  TextInput, Table, Avatar, Badge, Loader, Center, 
  ThemeIcon, Box 
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { 
  IconSearch, IconUserPlus, IconUserCheck, 
  IconClock, IconArrowLeft, IconUsers
} from '@tabler/icons-react';
import { Friendship, FriendshipDoc, User, UserWithFriendshipStatus } from '@/app/types';

export default function FriendsPage() {
  const router = useRouter();
  const { user: currentUser, loading: authLoading } = useAuth();
  
  const [users, setUsers] = useState<User[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  useEffect(() => {
    async function fetchData() {
      if (!currentUser) return;
      try {
        // Fetch all users
        const usersSnapshot = await getDocs(collection(db, environment === 'development' ? 'users_dev' : 'users'));
        const userList: User[] = [];
        usersSnapshot.forEach((docSnap) => {
          if (docSnap.id !== currentUser.id) {
            userList.push({ id: docSnap.id, ...(docSnap.data() as any) });
          }
        });
        setUsers(userList);

        // Fetch friendships
        const friendshipsSnapshot = await getDocs(collection(db, environment === 'development' ? 'friendships_dev' : 'friendships'));
        const friendshipList: Friendship[] = [];
        friendshipsSnapshot.forEach((docSnap) => {
          const data = docSnap.data() as FriendshipDoc;
          if (data.senderId === currentUser.id || data.receiverId === currentUser.id) {
            friendshipList.push({ id: docSnap.id, ...data });
          }
        });
        setFriendships(friendshipList);
      } catch (err) {
        notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to load users or friendships' });
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && currentUser) {
      fetchData();
    }
  }, [currentUser, authLoading]);

  // Combine users with their friendship status relative to current user
  const usersWithStatus: UserWithFriendshipStatus[] = useMemo(() => {
    if (!currentUser) return [];

    return users.map((targetUser) => {
      const friendship = friendships.find(
        (f) =>
          (f.senderId === currentUser.id && f.receiverId === targetUser.id) ||
          (f.senderId === targetUser.id && f.receiverId === currentUser.id)
      );

      if (!friendship) {
        return { ...targetUser, friendshipStatus: 'none' };
      }

      if (friendship.status === 'accepted') {
        return { ...targetUser, friendshipStatus: 'accepted', friendshipId: friendship.id };
      }

      if (friendship.senderId === currentUser.id) {
        return { ...targetUser, friendshipStatus: 'pending_sent', friendshipId: friendship.id };
      } else {
        return { ...targetUser, friendshipStatus: 'pending_received', friendshipId: friendship.id };
      }
    });
  }, [users, friendships, currentUser]);

  // Filter by display name search
  const filteredUsers = useMemo(() => {
    return usersWithStatus.filter((u) =>
      u.displayName.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [usersWithStatus, searchQuery]);

  const handleSendRequest = async (targetUserId: string) => {
    if (!currentUser) return;
    setActionLoadingId(targetUserId);
    try {
      const friendshipRef = doc(collection(db, environment === 'development' ? 'friendships_dev' : 'friendships'));
      const newFriendship: FriendshipDoc = {
        senderId: currentUser.id,
        receiverId: targetUserId,
        status: 'pending',
      };

      await setDoc(friendshipRef, newFriendship);
      
      setFriendships((prev) => [...prev, { id: friendshipRef.id, ...newFriendship }]);
      notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Friend request sent!' });
    } catch (err) {
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to send friend request' });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptRequest = async (friendshipId: string) => {
    setActionLoadingId(friendshipId);
    try {
      const friendshipRef = doc(db, environment === 'development' ? 'friendships_dev' : 'friendships', friendshipId);
      await setDoc(friendshipRef, { status: 'accepted' }, { merge: true });

      setFriendships((prev) =>
        prev.map((f) => (f.id === friendshipId ? { ...f, status: 'accepted' } : f))
      );
      notifications.show({ color: 'green', mt: 70, title: 'Success', message: 'Friend request accepted!' });
    } catch (err) {
      notifications.show({ color: 'red', mt: 70, title: 'Error', message: 'Failed to accept request' });
    } finally {
      setActionLoadingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <Container size="md" my={30} pb={80} pt={40}>
      {/* Navigation & Header */}
      <Group justify="space-between" align="center" mb="xl">
        <Group gap="md">
          <ThemeIcon color="blue" variant="light" size={44} radius="md">
            <IconUsers size={24} />
          </ThemeIcon>
          <div>
            <Title order={2} c="white" fw={800}>Find Friends</Title>
            <Text c="dimmed" size="sm" mt={2}>
              Search players and manage your friend connections
            </Text>
          </div>
        </Group>

        <Button 
          variant="subtle" 
          color="gray"
          size="sm"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => router.push('/profile')}
        >
          Profile
        </Button>
      </Group>

      {/* Main Stack Content */}
      <Stack gap="md">
        <TextInput
          placeholder="Search by display name..."
          size="md"
          leftSection={<IconSearch size={18} color="var(--mantine-color-blue-4)" />}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.currentTarget.value)}
          styles={{
            input: {
              backgroundColor: 'var(--mantine-color-dark-8)',
              borderColor: 'var(--mantine-color-dark-5)',
              color: 'white',
            }
          }}
        />

        <Table.ScrollContainer minWidth={350}>
          <Table 
            verticalSpacing="sm" 
            horizontalSpacing="sm"
            bg="var(--mantine-color-dark-8)"
            style={{ 
              borderRadius: 'var(--mantine-radius-md)', 
              overflow: 'hidden',
              border: '1px solid var(--mantine-color-dark-5)' 
            }}
          >
            <Table.Thead bg="var(--mantine-color-dark-9)">
              <Table.Tr>
                <Table.Th c="dimmed" style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  User
                </Table.Th>
                <Table.Th c="dimmed" ta="right" style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Status / Action
                </Table.Th>
              </Table.Tr>
            </Table.Thead>

            <Table.Tbody>
              {filteredUsers.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={2} align="center">
                    <Text c="dimmed" py="xl" size="md">
                      No players found
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                filteredUsers.map((u) => {
                  const isLoading = actionLoadingId === u.id || actionLoadingId === u.friendshipId;

                  return (
                    <Table.Tr key={u.id} style={{ borderColor: 'var(--mantine-color-dark-6)' }}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar size="md" radius="xl" color="blue">
                            {u.displayName?.charAt(0) || '?'}
                          </Avatar>
                          <Box style={{ overflow: 'hidden' }}>
                            <Text fw={600} size="sm" c="white" truncate>
                              {u.displayName}
                            </Text>
                          </Box>
                        </Group>
                      </Table.Td>

                      <Table.Td ta="right">
                        {u.friendshipStatus === 'none' && (
                          <Button
                            size="sm"
                            variant="light"
                            color="blue"
                            leftSection={<IconUserPlus size={16} />}
                            loading={isLoading}
                            onClick={() => handleSendRequest(u.id)}
                          >
                            Add Friend
                          </Button>
                        )}

                        {u.friendshipStatus === 'pending_sent' && (
                          <Group justify="flex-end" gap={6} wrap="nowrap">
                            <Badge size="sm" variant="light" color="yellow" radius="sm" leftSection={<IconClock size={12} />}>
                              Request Sent
                            </Badge>
                          </Group>
                        )}

                        {u.friendshipStatus === 'pending_received' && (
                          <Group justify="flex-end" gap={6} wrap="nowrap">
                            <Button
                              size="sm"
                              color="green"
                              loading={isLoading}
                              onClick={() => u.friendshipId && handleAcceptRequest(u.friendshipId)}
                            >
                              Accept
                            </Button>
                          </Group>
                        )}

                        {u.friendshipStatus === 'accepted' && (
                          <Group justify="flex-end" gap={6} wrap="nowrap">
                            <Badge size="sm" variant="light" color="green" radius="sm" leftSection={<IconUserCheck size={12} />}>
                              Friends
                            </Badge>
                          </Group>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  );
                })
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Stack>
    </Container>
  );
}