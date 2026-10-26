'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Paper, Group, UnstyledButton, Text, rem } from '@mantine/core';
import { IconDashboard, IconBallFootball, IconNewSection, IconUser } from '@tabler/icons-react';

export function BottomNav() {
  const pathname = usePathname();

  // Hide the navigation bar on auth pages
  if (pathname === '/login' || pathname === '/register') {
    return null;
  }

  const items = [
    { label: 'Dashboard', icon: IconDashboard, path: '/dashboard', key: 1 },
    { label: 'Stats', icon: IconBallFootball, path: '/stats', key: 2 },
    { label: 'New', icon: IconNewSection, path: '/new', key: 3 },
    { label: 'Profile', icon: IconUser, path: '/profile', key: 4 },
  ];

  return (
    <Paper 
      shadow="md" 
      p="xs"
      pb={25}
      withBorder 
      style={{ 
        position: 'fixed', 
        bottom: 0, 
        left: 0, 
        right: 0, 
        zIndex: 100,
        borderRadius: 0,
        paddingBottom: 'calc(var(--mantine-spacing-xs) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <Group justify="space-around" wrap="nowrap">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.path;

          return (
            <UnstyledButton
              key={item.key}
              component={Link}
              href={item.path}
              prefetch={true}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: rem(8),
                color: isActive ? 'var(--mantine-color-blue-filled)' : 'var(--mantine-color-dimmed)',
              }}
            >
              <Icon style={{ width: rem(22), height: rem(22) }} stroke={isActive ? 2.5 : 1.5} />
              <Text size="s" mt={2} fw={isActive ? 600 : 400}>
                {item.label}
              </Text>
            </UnstyledButton>
          );
        })}
      </Group>
    </Paper>
  );
}