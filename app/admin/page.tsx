'use client';
import { useEffect, useState } from 'react';
import {
  Container,
  Title,
  Text,
  Box,
  Group,
  Loader,
  Center,
  Paper,
  Table,
  Avatar,
  Switch, 
  Card,
  ThemeIcon,
  SimpleGrid,
} from '@mantine/core';
import { collection, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/lib/firebase/AuthProvider';
import { UserDoc } from '@/app/types';
import CloseSeason from "@/app/components/CloseSeason";
import { CloseBetsButton } from '@/app/components/CloseBets';
import { IconShieldLock, IconUserShield } from '@tabler/icons-react';

export default function AdminPanelPage() {
  const { user, loading: authLoading } = useAuth();
  const [currentUserData, setCurrentUserData] = useState<UserDoc | null>(null);
  const [allUsers, setAllUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';

  useEffect(() => {
    async function verifyAdminAndFetchUsers() {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const userDocRef = doc(db, environment === 'development' ? 'users_dev' : 'users', user.id);
        const userSnap = await getDoc(userDocRef);
        const data = userSnap.data() as Record<string, any> | undefined;

        if (userSnap.exists() && data) {
          const userData = { id: userSnap.id, ...data } as UserDoc;
          setCurrentUserData(userData);

          if (userData.isAdmin) {
            const usersRef = collection(db, environment === 'development' ? 'users_dev' : 'users');
            const snapshot = await getDocs(usersRef);
            const usersList: UserDoc[] = [];
            snapshot.forEach((docSnap) => {
              const docData = docSnap.data() as Record<string, any>;
              usersList.push({ id: docSnap.id, ...docData } as UserDoc);
            });
            setAllUsers(usersList);
          }
        }
      } catch (err) {
        console.error('Failed to load admin data', err);
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading) {
      verifyAdminAndFetchUsers();
    }
  }, [user, authLoading]);

  const handlePermissionToggle = async (userId: string, field: 'canEdit' | 'canDelete', currentValue: boolean) => {
    setActionLoading(userId);
    try {
      const userRef = doc(db, environment === 'development' ? 'users_dev' : 'users', userId);
      const updatePayload = {
        [`permissions.${field}`]: !currentValue
      };

      await updateDoc(userRef, updatePayload);

      setAllUsers((prev) =>
        prev.map((u) => {
          if (u.id === userId) {
            return {
              ...u,
              permissions: {
                ...u.permissions,
                [field]: !currentValue,
              },
            };
          }
          return u;
        })
      );
    } catch (err) {
      console.error('Failed to update user rights', err);
      alert('Failed to save permissions change.');
    } finally {
      setActionLoading(null);
    }
  };

  if (authLoading || loading) {
    return (
      <Center h="calc(100vh - 70px)" bg="var(--mantine-color-dark-9)">
        <Loader size="sm" />
      </Center>
    );
  }

  if (!user || !currentUserData || !currentUserData.isAdmin) {
    return (
      <Container size="xs" my={40}>
        <Paper p="lg" radius="md" bg="var(--mantine-color-dark-8)" withBorder style={{ borderColor: 'var(--mantine-color-dark-7)' }} ta="center">
          <ThemeIcon color="red" size={48} radius="xl" variant="light" mb="sm" mx="auto">
            <IconShieldLock size={24} />
          </ThemeIcon>
          <Title order={3} c="white" mb={4}>Access Denied</Title>
          <Text c="dimmed" size="xs">
            You do not have administrative privileges required to access this panel.
          </Text>
        </Paper>
      </Container>
    );
  }

  return (
    <Container size="sm" my={16} pt={70} pb={40}>
      <Group justify="space-between" align="center" mb="md">
        <div>
          <Group gap={8}>
            <ThemeIcon size="md" radius="sm" color="blue" variant="light">
              <IconUserShield size={18} />
            </ThemeIcon>
            <Title order={3} c="white" fw={700}>Admin User Management</Title>
          </Group>
          <Text c="dimmed" size="md" mt={2}>
            Manage user permissions
          </Text>
        </div>
      </Group>

      <Card radius="md" p={0} withBorder bg="var(--mantine-color-dark-8)" style={{ borderColor: 'var(--mantine-color-dark-7)' }}>
        <Box px="md" py={8} style={{ borderBottom: '1px solid var(--mantine-color-dark-7)' }}>
          <Text size="xs" fw={600} c="dimmed" tt="uppercase">Registered Users ({allUsers.length})</Text>
        </Box>

        {allUsers.length === 0 ? (
          <Text c="dimmed" ta="center" py={40} size="sm">No users found.</Text>
        ) : (
          <Table.ScrollContainer minWidth={320}>
            <Table verticalSpacing="sm" horizontalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th c="dimmed" fz="xs">User</Table.Th>
                  <Table.Th c="dimmed" ta="center" fz="xs" style={{ width: 68 }}>Edit</Table.Th>
                  <Table.Th c="dimmed" ta="center" fz="xs" style={{ width: 68 }}>Delete</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {allUsers.map((u) => {
                  const isSelf = u.id === user.id;
                  const isProcessing = actionLoading === u.id;

                  return (
                    <Table.Tr key={u.id}>
                      <Table.Td style={{ maxWidth: 160 }}>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar radius="xl" size={32} color="blue">
                            {(u.displayName || u.email || 'U').charAt(0).toUpperCase()}
                          </Avatar>
                          <Box style={{ overflow: 'hidden', minWidth: 0 }}>
                            <Text size="sm" fw={600} c="white" truncate>
                              {u.displayName || 'No Name'} {isSelf && '(You)'}
                            </Text>
                            <Text size="xs" c="dimmed" truncate>{u.email}</Text>
                          </Box>
                        </Group>
                      </Table.Td>

                      {/* Edit Permission Toggle */}
                      <Table.Td ta="center">
                        <Switch
                          checked={u.permissions?.canEdit ?? false}
                          disabled={isProcessing}
                          onChange={() => handlePermissionToggle(u.id, 'canEdit', u.permissions?.canEdit ?? false)}
                          color="blue"
                          size="md"
                          style={{ display: 'inline-flex' }}
                        />
                      </Table.Td>

                      {/* Delete Permission Toggle */}
                      <Table.Td ta="center">
                        <Switch
                          checked={u.permissions?.canDelete ?? false}
                          disabled={isProcessing}
                          onChange={() => handlePermissionToggle(u.id, 'canDelete', u.permissions?.canDelete ?? false)}
                          color="blue"
                          size="md"
                          style={{ display: 'inline-flex' }}
                        />
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>
      {/* Season & Bet Control Cards */}
      {environment === 'development' && (
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          <CloseSeason />
          <CloseBetsButton />
        </SimpleGrid>
      )}
    </Container>
  );
}