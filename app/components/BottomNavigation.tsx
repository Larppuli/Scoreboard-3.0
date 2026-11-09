'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, Text, UnstyledButton, useComputedColorScheme } from '@mantine/core';
import {
  IconDashboard,
  IconBallFootball,
  IconPlus,
  IconCoinEuro,
  IconUser,
} from '@tabler/icons-react';

const items = [
  { label: 'Dashboard', icon: IconDashboard, path: '/dashboard' },
  { label: 'Stats', icon: IconBallFootball, path: '/stats' },
  { label: 'New', icon: IconPlus, path: '/new' },
  { label: 'Bets', icon: IconCoinEuro, path: '/bets' },
  { label: 'Profile', icon: IconUser, path: '/profile' },
];

const CENTER_INDEX = 2;

export function BottomNav() {
  const pathname = usePathname();
  const scheme = useComputedColorScheme('light');
  const isDark = scheme === 'dark';

  // Hide the navigation bar on auth pages
  if (pathname === '/login' || pathname === '/register') {
    return null;
  }

  const activeIndex = items.findIndex(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );
  // The sliding highlight only follows the regular tabs, not the centre action button
  const showIndicator = activeIndex !== -1 && activeIndex !== CENTER_INDEX;

  return (
    <Box
      component="nav"
      aria-label="Main navigation"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
        display: 'flex',
        justifyContent: 'center',
        padding: `0 ${14}px`,
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        pointerEvents: 'none', // only the bar itself is tappable
      }}
    >
      <Box
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          alignItems: 'center',
          width: '100%',
          maxWidth: 440,
          height: 66,
          borderRadius: 26,
          pointerEvents: 'auto',
          background: isDark ? 'rgba(28, 30, 38, 0.72)' : 'rgba(255, 255, 255, 0.78)',
          backdropFilter: 'blur(18px) saturate(180%)',
          WebkitBackdropFilter: 'blur(18px) saturate(180%)',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'}`,
          boxShadow: isDark
            ? '0 14px 36px rgba(0,0,0,0.5)'
            : '0 14px 36px rgba(15,23,42,0.14), 0 2px 6px rgba(15,23,42,0.05)',
        }}
      >
        {/* Sliding highlight behind the active tab */}
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            top: 7,
            bottom: 7,
            left: 0,
            width: '20%',
            padding: '0 5px',
            boxSizing: 'border-box',
            transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
            opacity: showIndicator ? 1 : 0,
            transition:
              'transform 320ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease',
            pointerEvents: 'none',
          }}
        >
          <Box
            style={{
              width: '100%',
              height: '100%',
              borderRadius: 18,
              background: isDark
                ? 'rgba(76, 110, 245, 0.22)'
                : 'rgba(76, 110, 245, 0.12)',
            }}
          />
        </Box>

        {items.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === activeIndex;
          const isCenter = index === CENTER_INDEX;

          if (isCenter) {
            return (
              <UnstyledButton
                key={item.path}
                component={Link}
                href={item.path}
                prefetch
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  position: 'relative',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  height: '100%',
                }}
              >
                <Box
                  style={{
                    width: 54,
                    height: 54,
                    marginTop: -26, // lifts the button above the bar
                    borderRadius: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    background: 'linear-gradient(135deg, #5c7cfa 0%, #4263eb 55%, #7048e8 100%)',
                    boxShadow: isActive
                      ? '0 10px 24px rgba(66, 99, 235, 0.55), 0 0 0 4px rgba(66, 99, 235, 0.18)'
                      : '0 10px 22px rgba(66, 99, 235, 0.42)',
                    transform: isActive ? 'translateY(-2px) rotate(90deg)' : 'none',
                    transition:
                      'transform 320ms cubic-bezier(0.32, 0.72, 0, 1), box-shadow 240ms ease',
                  }}
                >
                  <Icon size={26} stroke={2.4} />
                </Box>
              </UnstyledButton>
            );
          }

          return (
            <UnstyledButton
              key={item.path}
              component={Link}
              href={item.path}
              prefetch
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                height: '100%',
                color: isActive
                  ? 'var(--mantine-color-blue-filled)'
                  : 'var(--mantine-color-dimmed)',
                WebkitTapHighlightColor: 'transparent',
                transition: 'color 200ms ease',
              }}
            >
              <Icon
                size={23}
                stroke={isActive ? 2.2 : 1.6}
                style={{
                  transform: isActive ? 'translateY(-1px) scale(1.08)' : 'none',
                  transition: 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)',
                }}
              />
              <Text
                component="span"
                fz={10.5}
                lh={1}
                fw={isActive ? 650 : 500}
                style={{ letterSpacing: 0.1 }}
              >
                {item.label}
              </Text>
            </UnstyledButton>
          );
        })}
      </Box>
    </Box>
  );
}