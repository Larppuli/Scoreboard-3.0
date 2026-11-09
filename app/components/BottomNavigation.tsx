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
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
 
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
        padding: '0 14px',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
        pointerEvents: 'none',
      }}
    >
      <Box
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          width: '100%',
          maxWidth: 480,
          height: 74,
          padding: '0 10px',
          borderRadius: 40,
          pointerEvents: 'auto',
          background: isDark ? '#1f212c' : '#14151c',
          border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)'}`,
          boxShadow: isDark
            ? '0 18px 40px rgba(0,0,0,0.6)'
            : '0 18px 40px rgba(20,21,28,0.35), 0 4px 10px rgba(20,21,28,0.2)',
        }}
      >
        {items.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === activeIndex;
 
          // Centre action button: raised, always above the bar
          if (index === CENTER_INDEX) {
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
                  zIndex: 2,
                  flex: '0 0 auto',
                  width: 76,
                  height: 74,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  WebkitTapHighlightColor: 'transparent',
                }}
              >
                <Box
                  style={{
                    position: 'relative',
                    zIndex: 3,
                    width: 64,
                    height: 64,
                    marginTop: -34,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    background: 'linear-gradient(140deg, #748ffc 0%, #4c6ef5 50%, #7048e8 100%)',
                    // ring in the page colour gives a "cut-out" look against the bar
                    border: '6px solid var(--mantine-color-body)',
                    boxShadow: isActive
                      ? '0 12px 26px rgba(76, 110, 245, 0.6)'
                      : '0 10px 22px rgba(76, 110, 245, 0.4)',
                    transform: isActive ? 'rotate(135deg) scale(1.04)' : 'rotate(0deg) scale(1)',
                    transition: `transform 380ms ${EASE}, box-shadow 240ms ease`,
                  }}
                >
                  <Icon size={28} stroke={2.6} />
                </Box>
              </UnstyledButton>
            );
          }
 
          // Regular tabs: the active one expands into a light pill with its label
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
                flex: isActive ? '2.4 1 0' : '1 1 0',
                minWidth: 0,
                height: 54,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                borderRadius: 27,
                overflow: 'hidden',
                background: isActive ? '#f4f5fb' : 'transparent',
                color: isActive ? '#14151c' : 'rgba(255,255,255,0.62)',
                transition: `flex-grow 380ms ${EASE}, background 260ms ease, color 260ms ease`,
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Icon size={25} stroke={isActive ? 2.2 : 1.7} style={{ flexShrink: 0 }} />
              <Text
                component="span"
                fz={13}
                fw={650}
                lh={1}
                style={{
                  maxWidth: isActive ? 80 : 0,
                  opacity: isActive ? 1 : 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  transition: `max-width 380ms ${EASE}, opacity 220ms ease`,
                }}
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
 