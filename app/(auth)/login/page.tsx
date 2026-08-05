// app/(auth)/login/page.tsx
'use client';
import { useForm, isEmail } from '@mantine/form';
import { TextInput, PasswordInput, Button, Paper, Title, Text, Anchor, Container, Stack, Center, rem, Divider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase/client';
import { IconBallFootball } from '@tabler/icons-react';

export default function LoginPage() {
  const router = useRouter();
  
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: { 
      email: isEmail('Invalid email'), 
      password: (v) => (v.length ? null : 'Password is required') 
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password);
      router.push('/dashboard');
    } catch (err: any) {
      notifications.show({ 
        color: 'red', 
        title: 'Login failed', 
        message: 'Incorrect email or password' 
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
            Welcome back, log in to track your games
          </Text>
        </Stack>

        <form onSubmit={handleSubmit}>
          <Stack>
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
            Log in
          </Button>
        </form>

        <Divider label="Or" labelPosition="center" my="lg" />

        <Text c="dimmed" ta="center" fz="sm">
          No account yet?{' '}
          <Anchor href="/register" fw={500} size="sm">
            Register here
          </Anchor>
        </Text>
      </Paper>
    </Container>
  );
}