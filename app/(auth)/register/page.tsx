// app/(auth)/register/page.tsx
'use client';
import { useForm, isEmail, hasLength } from '@mantine/form';
import { TextInput, PasswordInput, Button, Paper, Title, Text, Anchor, Container, Stack, Center, rem, Divider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDocs, collection, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase/client';
import { IconBallFootball } from '@tabler/icons-react';
import { UserDoc } from '@/app/types';
import { useState } from 'react';

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'production';
  
  const form = useForm({
    initialValues: { name: '', email: '', password: '' },
    validate: {
      name: hasLength({ min: 2 }, 'Name must be at least 2 characters'),
      email: isEmail('Invalid email'),
      password: hasLength({ min: 6 }, 'Password must be at least 6 characters'),
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
  setLoading(true);
  try {
    const collectionName = environment === 'development' ? 'users_dev' : 'users';
    const usersRef = collection(db, collectionName);
    const q = query(usersRef, where('displayName', '==', values.name.trim()));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      notifications.show({
        color: 'red',
        title: 'Registration failed',
        message: 'This username is already taken. Please choose another one.',
      });
      setLoading(false);
      return;
    }

    // 1. Create auth user
    const cred = await createUserWithEmailAndPassword(auth, values.email, values.password);
    
    // 2. Update display name in Firebase Auth
    await updateProfile(cred.user, { displayName: values.name.trim() });
    
    // 3. Create user document in Firestore
    const newUser: UserDoc = {
      id: cred.user.uid,
      displayName: values.name.trim(),
      email: values.email,
      isAdmin: false,
      permissions: {
        canEdit: false,
        canDelete: false,
      },
      pushTokens: [],
      createdAt: serverTimestamp() as any,
    };

    await setDoc(doc(db, 'users', cred.user.uid), newUser);
    
    // ❌ REMOVED: router.push('/dashboard');
    // AuthProvider will automatically redirect to /dashboard once Firebase Auth updates!
  } catch (err: any) {
    setLoading(false); // Reset loading state on error
    let message = 'Please try again later.';
    if (err.code === 'auth/email-already-in-use') message = 'This email is already registered.';
    
    notifications.show({ 
      color: 'red', 
      title: 'Registration failed', 
      message: message 
    });
  }
});

  return (
    <Container size={460} my={80}>
      <Paper radius="md" p="xl" withBorder shadow="md">
        <Stack align="center" mb="lg">
          <Center
            w={50}
            h={50}
            bg="var(--mantine-color-blue-filled)"
            style={{ borderRadius: '50%' }}
          >
            <IconBallFootball style={{ width: rem(30), height: rem(30) }} stroke={1.5} color="white" />
          </Center>
          <Title order={1} ta="center" fw={900} style={{ letterSpacing: rem(-0.5) }}>
            Poikainscore
          </Title>
          <Text c="dimmed" fz="sm" ta="center" mt={-10}>
            Track your games with friends
          </Text>
        </Stack>

        <form onSubmit={handleSubmit}>
          <Stack>
            <TextInput 
              label="Name" 
              placeholder="Your name" 
              required 
              size="md"
              {...form.getInputProps('name')} 
            />
            <TextInput 
              label="Email" 
              placeholder="you@example.com" 
              required 
              size="md"
              {...form.getInputProps('email')} 
            />
            <PasswordInput 
              label="Password" 
              placeholder="Your password" 
              required 
              size="md"
              {...form.getInputProps('password')} 
            />
          </Stack>

          <Button type="submit" fullWidth mt="xl" size="md">
            Register account
          </Button>
        </form>

        <Divider label="Or" labelPosition="center" my="lg" />

        <Text c="dimmed" ta="center" fz="sm">
          Already have an account?{' '}
          <Anchor href="/login" fw={500} size="sm">
            Log in here
          </Anchor>
        </Text>
      </Paper>
    </Container>
  );
}